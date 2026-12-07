import { useEffect, useRef, useState } from 'react'
import { Home, CalendarDays, Clock, User } from 'lucide-react'
import { supabase } from './supabase'
import Inicio from './Inicio'
import Agenda from './Agenda'
import AgendaMedico from './AgendaMedico'
import Historico from './Historico'
import Perfil from './Perfil'
import Teleconsulta from './Teleconsulta'
import { Carregando } from './Logo'

const ABAS_PACIENTE = [
  { id: 'inicio', nome: 'Início', Icone: Home },
  { id: 'agenda', nome: 'Agenda', Icone: CalendarDays },
  { id: 'historico', nome: 'Histórico', Icone: Clock },
  { id: 'perfil', nome: 'Perfil', Icone: User },
]
const ABAS_MEDICO = [
  { id: 'agenda', nome: 'Agenda', Icone: CalendarDays },
  { id: 'perfil', nome: 'Perfil', Icone: User },
]

export default function Shell({ user }) {
  const [perfil, setPerfil] = useState(null)
  const [aba, setAba] = useState(null)
  const [sala, setSala] = useState(null)

  useEffect(() => {
    supabase.from('profiles').select('nome,papel').eq('id', user.id).single().then(({ data }) => {
      const p = data ?? { nome: '', papel: 'paciente' }
      setPerfil(p)
      setAba(p.papel === 'medico' ? 'agenda' : 'inicio')
    })
  }, [user.id])

  // Ao trocar de aba, leva o foco ao conteúdo (leitores de tela anunciam a nova tela)
  const mainRef = useRef(null)
  const abaAntes = useRef(null)
  useEffect(() => {
    if (abaAntes.current && aba && abaAntes.current !== aba) mainRef.current?.focus({ preventScroll: true })
    abaAntes.current = aba
  }, [aba])

  if (!perfil) return <Carregando />
  if (sala) return <Teleconsulta sala={sala} onSair={() => setSala(null)} />

  const medico = perfil.papel === 'medico'
  const abas = medico ? ABAS_MEDICO : ABAS_PACIENTE
  const nome = perfil.nome

  // Paciente entra pelo cartão do atendimento; médico, pela agenda dele
  const entrarPaciente = (ag) => setSala({
    id: ag.id, papel: 'paciente',
    titulo: ag.horarios.especialidades.nome, subtitulo: ag.horarios.medico?.nome ?? '',
  })
  const entrarMedico = (a) => setSala({
    id: a.id, papel: 'medico', titulo: a.paciente_nome, subtitulo: a.especialidade_nome,
  })

  return (
    <>
      <main className="tela com-nav" ref={mainRef} tabIndex={-1}>
        {aba === 'inicio' && <Inicio nome={nome} irPara={setAba} onEntrar={entrarPaciente} />}
        {aba === 'agenda' && (medico ? <AgendaMedico onEntrar={entrarMedico} /> : <Agenda onEntrar={entrarPaciente} />)}
        {aba === 'historico' && <Historico />}
        {aba === 'perfil' && <Perfil user={user} nome={nome} papel={perfil.papel} onSalvou={(n) => setPerfil((p) => ({ ...p, nome: n }))} />}
      </main>

      <nav className="nav" aria-label="Navegação principal">
        {abas.map(({ id, nome: rotulo, Icone }) => (
          <button key={id} className={aba === id ? 'ativa' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>
            <Icone size={22} />{rotulo}
          </button>
        ))}
      </nav>
    </>
  )
}
