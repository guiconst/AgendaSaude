import { useEffect, useState } from 'react'
import { Video, Clock } from 'lucide-react'
import { supabase } from './supabase'
import { JANELA, mensagemDeErro, podeEntrarEm, useAgora } from './agendamentos'
import { fmtDataLonga, fmtHora } from './datas'

function situacao(a, agora) {
  const ini = new Date(a.inicio).getTime()
  if (a.status === 'realizada') return { texto: 'Realizada', classe: 'selo-neutro' }
  if (a.status === 'em_andamento') return { texto: 'Em andamento', classe: 'selo-andamento' }
  if (agora > ini + JANELA.depois) return { texto: 'Não realizada', classe: 'selo-neutro' }
  return { texto: 'Agendada', classe: 'selo-neutro' }
}

export default function AgendaMedico({ onEntrar }) {
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  const [encerrando, setEncerrando] = useState(null)
  const agora = useAgora()

  const carregar = () =>
    supabase.rpc('minha_agenda').then(({ data, error }) => {
      if (error) { setErro('Não foi possível carregar sua agenda.'); setLista((l) => l ?? []) } else { setErro(''); setLista(data) }
    })

  useEffect(() => {
    carregar()
    const t = setInterval(carregar, 60_000) // novas marcações aparecem sem recarregar
    return () => clearInterval(t)
  }, [])

  async function encerrar(id) {
    setErro('')
    const { error } = await supabase.rpc('encerrar_consulta', { p_id: id })
    if (error) setErro(mensagemDeErro(error))
    setEncerrando(null)
    carregar()
  }

  const dias = (lista ?? []).reduce((acc, a) => {
    ;(acc[fmtDataLonga(a.inicio)] ||= []).push(a)
    return acc
  }, {})

  return (
    <>
      <h1>Minha agenda</h1>
      <p className="sub">Consultas marcadas nos seus horários.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {lista === null && <p className="vazio">Carregando…</p>}
      {lista?.length === 0 && <p className="vazio">Nenhuma consulta marcada nos seus horários por enquanto.</p>}

      {Object.entries(dias).map(([dia, itens]) => (
        <section key={dia}>
          <h2 className="titulo mes">{dia}</h2>
          {itens.map((a) => {
            const sit = situacao(a, agora)
            const liberado = podeEntrarEm(a.status, a.inicio, agora)
            const abreEm = fmtHora(new Date(new Date(a.inicio).getTime() - JANELA.antes))
            return (
              <article key={a.id} className="atend">
                <strong>{fmtHora(a.inicio)} · {a.paciente_nome} <span className={sit.classe}>{sit.texto}</span></strong>
                <span className="atend-linha">{a.especialidade_nome}</span>

                {liberado && (
                  <button className="btn entrar" onClick={() => onEntrar(a)}>
                    <Video size={18} /> {a.status === 'em_andamento' ? 'Voltar à consulta' : 'Iniciar atendimento'}
                  </button>
                )}
                {a.status === 'confirmado' && !liberado && agora < new Date(a.inicio).getTime() && (
                  <span className="atend-linha"><Clock size={16} /> A sala abre às {abreEm}</span>
                )}
                {a.status === 'em_andamento' && (encerrando === a.id ? (
                  <div className="confirma-cancel">
                    <span>Marcar como realizada?</span>
                    <button className="mini" onClick={() => encerrar(a.id)}>Sim, encerrar</button>
                    <button className="mini" onClick={() => setEncerrando(null)}>Voltar</button>
                  </div>
                ) : (
                  <button className="mini" onClick={() => setEncerrando(a.id)}>Encerrar consulta</button>
                ))}
              </article>
            )
          })}
        </section>
      ))}
    </>
  )
}
