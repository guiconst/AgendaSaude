-- Sprint 5 — Teleconsulta (videochamada) e médicos
-- Rode no SQL Editor do Supabase DEPOIS do sprint2.sql (e dos ajustes da Sprint 3).
-- Resumo: consultas passam a ser online e cada horário de consulta pertence a um médico.
-- Exames continuam presenciais, por unidade.

-- ========== 1) Papel no perfil ==========
-- Não existe policy de UPDATE em profiles, então ninguém consegue se promover a médico pelo app.
-- O papel só muda por SQL/administração.
alter table public.profiles
  add column papel text not null default 'paciente' check (papel in ('paciente','medico'));

-- ========== 2) Médicos ==========
create table public.medicos (
  id uuid primary key references public.profiles on delete cascade,
  especialidade_id int not null references public.especialidades,
  crm text not null,
  ativo boolean not null default true
);
alter table public.medicos enable row level security;
create policy "medico ve a propria ficha" on public.medicos
  for select to authenticated using (auth.uid() = id);

-- ========== 3) Horários: consulta tem médico, exame tem unidade ==========
alter table public.horarios add column medico_id uuid references public.medicos on delete cascade;
alter table public.horarios alter column unidade_id drop not null;
alter table public.horarios
  add constraint horarios_medico_ou_unidade check (medico_id is not null or unidade_id is not null);
create unique index horarios_medico_inicio_uq on public.horarios (medico_id, inicio) where medico_id is not null;
create index horarios_medico_idx on public.horarios (medico_id, inicio);

-- Remove os horários de consulta antigos (sem médico) que ninguém marcou.
-- Os que já têm agendamento ficam, para não perder histórico.
delete from public.horarios h
using public.especialidades e
where e.id = h.especialidade_id
  and e.tipo = 'consulta'
  and h.medico_id is null
  and not exists (select 1 from public.agendamentos a where a.horario_id = h.id);

-- ========== 4) Agendamentos: ciclo de vida da consulta ==========
alter table public.agendamentos
  add column iniciado_em timestamptz,
  add column encerrado_em timestamptz;

do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.agendamentos'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%confirmado%'
  loop
    execute format('alter table public.agendamentos drop constraint %I', c);
  end loop;
end $$;

alter table public.agendamentos
  add constraint agendamentos_status_check
  check (status in ('confirmado','em_andamento','realizada','cancelado'));

-- Um horário só pode ter um agendamento ativo (qualquer status diferente de cancelado).
-- Antes era só 'confirmado'; sem isso o horário "reapareceria livre" quando a consulta começa.
drop index public.agendamentos_horario_confirmado_uq;
create unique index agendamentos_horario_ativo_uq
  on public.agendamentos (horario_id) where status <> 'cancelado';

-- ========== 5) Geração de horários ==========
-- Exames: por unidade (como antes). Consultas: por médico ativo.
create or replace function public.gerar_horarios(p_dias int default 21)
returns int
language plpgsql security definer set search_path = public as $$
declare v_exames int; v_consultas int;
begin
  insert into public.horarios (especialidade_id, unidade_id, inicio)
  select e.id, u.id, ((hoje + n) + hr) at time zone 'America/Sao_Paulo'
  from (select (now() at time zone 'America/Sao_Paulo')::date as hoje) t
  cross join generate_series(0, p_dias) n
  cross join public.especialidades e
  cross join public.unidades u
  cross join unnest(array['08:00','09:00','10:00','11:00','14:00','15:00','16:00']::time[]) hr
  where e.tipo = 'exame'
    and extract(isodow from (hoje + n)) < 6
    and (((hoje + n) + hr) at time zone 'America/Sao_Paulo') > now()
  on conflict do nothing;
  get diagnostics v_exames = row_count;

  insert into public.horarios (especialidade_id, medico_id, inicio)
  select m.especialidade_id, m.id, ((hoje + n) + hr) at time zone 'America/Sao_Paulo'
  from (select (now() at time zone 'America/Sao_Paulo')::date as hoje) t
  cross join generate_series(0, p_dias) n
  cross join public.medicos m
  cross join unnest(array['08:00','09:00','10:00','11:00','14:00','15:00','16:00']::time[]) hr
  where m.ativo
    and extract(isodow from (hoje + n)) < 6
    and (((hoje + n) + hr) at time zone 'America/Sao_Paulo') > now()
  on conflict do nothing;
  get diagnostics v_consultas = row_count;

  return v_exames + v_consultas;
end $$;
-- Só o cron (postgres) precisa chamar; o app não.
revoke all on function public.gerar_horarios(int) from public, anon, authenticated;

-- ========== 6) Horários livres (agora com médico) ==========
drop function public.horarios_livres(int, date);
create function public.horarios_livres(p_especialidade_id int, p_dia date)
returns table (
  horario_id bigint, unidade_id int, unidade_nome text, unidade_endereco text,
  inicio timestamptz, medico_id uuid, medico_nome text, medico_crm text
)
language sql stable security definer set search_path = public as $$
  select h.id, u.id, u.nome, u.endereco, h.inicio, m.id, p.nome, m.crm
  from public.horarios h
  left join public.unidades u on u.id = h.unidade_id
  left join public.medicos m on m.id = h.medico_id
  left join public.profiles p on p.id = m.id
  where h.especialidade_id = p_especialidade_id
    and (h.inicio at time zone 'America/Sao_Paulo')::date = p_dia
    and h.inicio > now()
    and (h.medico_id is null or m.ativo)
    and not exists (select 1 from public.agendamentos a where a.horario_id = h.id and a.status <> 'cancelado')
  order by p.nome, u.nome, h.inicio;
$$;
revoke all on function public.horarios_livres(int, date) from public, anon;
grant execute on function public.horarios_livres(int, date) to authenticated;

-- ========== 7) Agendar (agora impede o médico de marcar o próprio horário) ==========
create or replace function public.agendar(p_horario_id bigint)
returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_inicio timestamptz;
  v_medico uuid;
  v_id bigint;
begin
  if v_uid is null then raise exception 'nao_autenticado'; end if;
  select inicio, medico_id into v_inicio, v_medico from public.horarios where id = p_horario_id;
  if v_inicio is null then raise exception 'horario_inexistente'; end if;
  if v_inicio <= now() then raise exception 'horario_passado'; end if;
  if v_medico = v_uid then raise exception 'agendamento_proprio'; end if;
  if exists (
    select 1 from public.agendamentos a join public.horarios h on h.id = a.horario_id
    where a.user_id = v_uid and a.status in ('confirmado','em_andamento') and h.inicio = v_inicio
  ) then raise exception 'conflito_usuario'; end if;
  begin
    insert into public.agendamentos (user_id, horario_id) values (v_uid, p_horario_id) returning id into v_id;
  exception when unique_violation then
    raise exception 'horario_indisponivel';
  end;
  return v_id;
end $$;

-- ========== 8) Leituras e ações por papel ==========
-- Paciente: seus atendimentos, já com médico e unidade (o paciente não lê a tabela de médicos).
create function public.meus_atendimentos()
returns table (
  id bigint, status text, inicio timestamptz, especialidade_nome text, tipo text,
  unidade_nome text, unidade_endereco text, medico_nome text, medico_crm text
)
language sql stable security definer set search_path = public as $$
  select a.id, a.status, h.inicio, e.nome, e.tipo, u.nome, u.endereco, pm.nome, m.crm
  from public.agendamentos a
  join public.horarios h on h.id = a.horario_id
  join public.especialidades e on e.id = h.especialidade_id
  left join public.unidades u on u.id = h.unidade_id
  left join public.medicos m on m.id = h.medico_id
  left join public.profiles pm on pm.id = m.id
  where a.user_id = auth.uid()
  order by h.inicio;
$$;
revoke all on function public.meus_atendimentos() from public, anon;
grant execute on function public.meus_atendimentos() to authenticated;

-- Médico: só as consultas dos horários dele, e do paciente apenas o nome (nunca o histórico).
create function public.minha_agenda()
returns table (id bigint, status text, inicio timestamptz, especialidade_nome text, paciente_nome text)
language sql stable security definer set search_path = public as $$
  select a.id, a.status, h.inicio, e.nome, p.nome
  from public.agendamentos a
  join public.horarios h on h.id = a.horario_id
  join public.especialidades e on e.id = h.especialidade_id
  join public.profiles p on p.id = a.user_id
  where h.medico_id = auth.uid()
    and a.status in ('confirmado','em_andamento','realizada')
    and h.inicio > now() - interval '1 day'
  order by h.inicio;
$$;
revoke all on function public.minha_agenda() from public, anon;
grant execute on function public.minha_agenda() to authenticated;

-- Médico encerra a consulta que ele iniciou.
create function public.encerrar_consulta(p_id bigint)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  update public.agendamentos a
     set status = 'realizada', encerrado_em = now()
    from public.horarios h
   where a.id = p_id and h.id = a.horario_id
     and h.medico_id = auth.uid() and a.status = 'em_andamento';
  if not found then raise exception 'nao_pode_encerrar'; end if;
end $$;
revoke all on function public.encerrar_consulta(bigint) from public, anon;
grant execute on function public.encerrar_consulta(bigint) to authenticated;
