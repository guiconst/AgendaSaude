-- Sprint 6 — Perfil e direitos do titular (LGPD art. 18)
-- Sem policy de UPDATE/DELETE em profiles: tudo passa por RPC, assim ninguém altera o próprio "papel" (promover a médico).

-- Revogação preserva o histórico (auditoria) em vez de apagar a linha
alter table public.consentimentos add column if not exists revogado_em timestamptz;

-- Atualiza só os campos que o paciente pode editar (CPF e papel ficam intocáveis)
create or replace function public.atualizar_perfil(p_nome text, p_telefone text, p_nascimento date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  if char_length(trim(p_nome)) < 3 then raise exception 'nome_invalido'; end if;
  if char_length(regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g')) < 10 then raise exception 'telefone_invalido'; end if;
  if p_nascimento is null or p_nascimento > current_date or p_nascimento < date '1900-01-01' then raise exception 'nascimento_invalido'; end if;
  update public.profiles
     set nome = trim(p_nome), telefone = trim(p_telefone), data_nascimento = p_nascimento
   where id = auth.uid();
end $$;

-- Revoga o consentimento (o app exige novo aceite no próximo acesso)
create or replace function public.revogar_consentimento()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  update public.consentimentos set revogado_em = now()
   where user_id = auth.uid() and revogado_em is null;
end $$;

-- Direito de eliminação: apaga a conta e, por cascata, perfil, consentimentos, agendamentos e registros
create or replace function public.excluir_minha_conta()
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_papel text;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  select papel into v_papel from public.profiles where id = auth.uid();
  if v_papel = 'medico' then raise exception 'conta_profissional'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.atualizar_perfil(text, text, date) from public, anon;
revoke all on function public.revogar_consentimento() from public, anon;
revoke all on function public.excluir_minha_conta() from public, anon;
grant execute on function public.atualizar_perfil(text, text, date) to authenticated;
grant execute on function public.revogar_consentimento() to authenticated;
grant execute on function public.excluir_minha_conta() to authenticated;
