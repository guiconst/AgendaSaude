import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Atendimentos do usuário (a função do banco já filtra pelo dono e traz médico e unidade).
// Mantém o formato aninhado que as telas já usam; "unidades" é null nas teleconsultas.
export async function buscarAgendamentos() {
  const { data, error } = await supabase.rpc('meus_atendimentos')
  if (error) throw error
  return data.map((r) => ({
    id: r.id,
    status: r.status,
    horarios: {
      inicio: r.inicio,
      especialidades: { nome: r.especialidade_nome, tipo: r.tipo },
      unidades: r.unidade_nome ? { nome: r.unidade_nome, endereco: r.unidade_endereco } : null,
      medico: r.medico_nome ? { nome: r.medico_nome, crm: r.medico_crm } : null,
    },
  }))
}

/* ---------- Janela da teleconsulta (a Edge Function aplica a mesma regra no servidor) ---------- */
const MIN = 60_000
export const JANELA = { antes: 10 * MIN, depois: 30 * MIN, fim: 90 * MIN }

const ATIVOS = ['confirmado', 'em_andamento']

// Pode entrar na sala? (consulta ativa e dentro da janela)
export function podeEntrarEm(status, inicio, agora = Date.now()) {
  if (!ATIVOS.includes(status)) return false
  const ini = new Date(inicio).getTime()
  const limite = status === 'em_andamento' ? JANELA.fim : JANELA.depois
  return agora >= ini - JANELA.antes && agora <= ini + limite
}

export const podeEntrar = (a, agora) =>
  a.horarios.especialidades.tipo === 'consulta' && podeEntrarEm(a.status, a.horarios.inicio, agora)

// Atendimentos que ainda importam: exames até o horário; consultas até acabar a janela de entrada
export const futuros = (lista) => {
  const agora = Date.now()
  return lista
    .filter((a) => {
      if (!ATIVOS.includes(a.status)) return false
      const ini = new Date(a.horarios.inicio).getTime()
      if (a.horarios.especialidades.tipo === 'exame') return a.status === 'confirmado' && ini > agora
      return agora <= ini + (a.status === 'em_andamento' ? JANELA.fim : JANELA.depois)
    })
    .sort((a, b) => new Date(a.horarios.inicio) - new Date(b.horarios.inicio))
}

// Relógio que reavalia a janela sem precisar recarregar a tela
export function useAgora(intervalo = 20_000) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), intervalo)
    return () => clearInterval(t)
  }, [intervalo])
  return agora
}

const MENSAGENS = {
  horario_indisponivel: 'Esse horário acabou de ser reservado por outra pessoa. Escolha outro.',
  conflito_usuario: 'Você já tem um atendimento marcado nesse mesmo horário.',
  horario_passado: 'Esse horário já passou. Escolha outro.',
  agendamento_proprio: 'Você não pode marcar uma consulta no seu próprio horário.',
  nao_pode_cancelar: 'Não foi possível cancelar. O atendimento pode já ter acontecido ou sido cancelado.',
  nao_pode_encerrar: 'Não foi possível encerrar. A consulta precisa estar em andamento.',
  nao_autenticado: 'Sua sessão expirou. Entre de novo.',
}

export const mensagemDeErro = (error) => {
  const chave = Object.keys(MENSAGENS).find((k) => error?.message?.includes(k))
  return chave ? MENSAGENS[chave] : 'Algo deu errado. Tente de novo.'
}
