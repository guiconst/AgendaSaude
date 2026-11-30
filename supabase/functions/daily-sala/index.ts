// Edge Function: daily-sala
// Cria (se preciso) a sala privada da consulta no Daily e devolve um token de entrada.
// A chave do Daily (DAILY_API_KEY) fica só aqui, nunca no front.
//
// Regras aplicadas NO SERVIDOR (o front só repete para mostrar o botão):
//  - só o paciente do agendamento ou o médico do horário entram;
//  - só consultas ativas (confirmada ou em andamento);
//  - janela: 10 min antes até 30 min depois do início (90 min se já estiver em andamento);
//  - token e sala expiram 90 min após o início; sala privada, sem gravação.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const DAILY = 'https://api.daily.co/v1'
const MIN = 60_000
const ANTES = 10 * MIN
const DEPOIS = 30 * MIN
const FIM = 90 * MIN

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ erro: 'metodo_invalido' }, 405)

  const chaveDaily = Deno.env.get('DAILY_API_KEY')
  if (!chaveDaily) {
    console.error('DAILY_API_KEY não configurada nos Secrets da função')
    return json({ erro: 'servidor_sem_chave' }, 500)
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // Quem está chamando
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(jwt)
  const user = auth?.user
  if (!user) return json({ erro: 'nao_autenticado' }, 401)

  let corpo: { agendamento_id?: unknown }
  try { corpo = await req.json() } catch { return json({ erro: 'corpo_invalido' }, 400) }
  const id = Number(corpo?.agendamento_id)
  if (!Number.isInteger(id) || id <= 0) return json({ erro: 'agendamento_invalido' }, 400)

  const { data: ag } = await admin
    .from('agendamentos')
    .select('id,user_id,status,horarios!inner(inicio,medico_id,especialidades!inner(tipo))')
    .eq('id', id)
    .maybeSingle()
  if (!ag) return json({ erro: 'sem_permissao' }, 403) // não revela se o agendamento existe

  const h = ag.horarios as { inicio: string; medico_id: string | null; especialidades: { tipo: string } }
  const ehMedico = h.medico_id === user.id
  const ehPaciente = ag.user_id === user.id
  if (!ehMedico && !ehPaciente) return json({ erro: 'sem_permissao' }, 403)
  if (h.especialidades.tipo !== 'consulta' || !h.medico_id) return json({ erro: 'nao_e_teleconsulta' }, 400)
  if (!['confirmado', 'em_andamento'].includes(ag.status)) return json({ erro: 'status_invalido' }, 409)

  const inicio = new Date(h.inicio).getTime()
  const agora = Date.now()
  if (agora < inicio - ANTES) return json({ erro: 'cedo_demais' }, 403)
  if (agora > inicio + (ag.status === 'em_andamento' ? FIM : DEPOIS)) return json({ erro: 'fora_da_janela' }, 403)

  const exp = Math.floor((inicio + FIM) / 1000)
  const cab = { Authorization: `Bearer ${chaveDaily}`, 'Content-Type': 'application/json' }
  const nomeSala = `consulta-${id}`

  // Sala: reaproveita se já existe, senão cria (privada: só entra com token)
  let sala = await fetch(`${DAILY}/rooms/${nomeSala}`, { headers: cab })
  if (sala.status === 404) {
    sala = await fetch(`${DAILY}/rooms`, {
      method: 'POST',
      headers: cab,
      body: JSON.stringify({
        name: nomeSala,
        privacy: 'private',
        properties: { exp, eject_at_room_exp: true, max_participants: 2, enable_chat: true },
      }),
    })
    if (!sala.ok) sala = await fetch(`${DAILY}/rooms/${nomeSala}`, { headers: cab }) // criada em paralelo pelo outro lado
  }
  if (!sala.ok) {
    console.error('Daily/rooms falhou', sala.status, await sala.text())
    return json({ erro: 'falha_sala' }, 502)
  }
  const { url } = await sala.json()

  const { data: perfil } = await admin.from('profiles').select('nome').eq('id', user.id).maybeSingle()
  const tk = await fetch(`${DAILY}/meeting-tokens`, {
    method: 'POST',
    headers: cab,
    body: JSON.stringify({
      properties: {
        room_name: nomeSala,
        is_owner: ehMedico, // médico modera a sala
        user_name: perfil?.nome ?? (ehMedico ? 'Médico' : 'Paciente'),
        exp,
        eject_at_token_exp: true,
      },
    }),
  })
  if (!tk.ok) {
    console.error('Daily/meeting-tokens falhou', tk.status, await tk.text())
    return json({ erro: 'falha_sala' }, 502)
  }
  const { token } = await tk.json()

  // O médico entrar é o que marca a consulta como "em andamento"
  if (ehMedico && ag.status === 'confirmado') {
    await admin.from('agendamentos')
      .update({ status: 'em_andamento', iniciado_em: new Date().toISOString() })
      .eq('id', id).eq('status', 'confirmado')
  }

  return json({ url, token, papel: ehMedico ? 'medico' : 'paciente' })
})
