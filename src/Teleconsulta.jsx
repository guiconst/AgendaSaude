import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, RotateCcw, CheckCircle2 } from 'lucide-react'
import { supabase } from './supabase'
import { mensagemDeErro } from './agendamentos'

const PADRAO = 'Não foi possível abrir a sala. Tente de novo.'
const ERROS_SALA = {
  cedo_demais: 'Ainda não está na hora. A sala abre 10 minutos antes do horário da consulta.',
  fora_da_janela: 'O tempo para entrar nessa consulta já passou.',
  sem_permissao: 'Você não faz parte dessa consulta.',
  status_invalido: 'Essa consulta não está mais ativa.',
  servidor_sem_chave: 'O serviço de vídeo ainda não está configurado. Avise a equipe.',
  falha_sala: 'O serviço de vídeo está indisponível no momento. Tente de novo em instantes.',
  nao_autenticado: 'Sua sessão expirou. Entre de novo.',
}

// Respostas não-2xx da Edge Function trazem { erro: "codigo" } no corpo
async function mensagemDaSala(error) {
  try {
    const corpo = await error.context.json()
    return ERROS_SALA[corpo?.erro] ?? PADRAO
  } catch {
    return PADRAO
  }
}

// Texto técnico do erro do Daily (para diagnosticar: rede bloqueada, câmera em uso, sala expirada etc.)
const detalheDoErro = (e) =>
  [e?.error?.type, e?.errorMsg || e?.error?.msg || e?.message].filter(Boolean).join(': ') || 'sem detalhe'

// sala = { id, titulo, subtitulo, papel: 'paciente' | 'medico' }
export default function Teleconsulta({ sala, onSair }) {
  const alvo = useRef(null)
  const [estado, setEstado] = useState('conectando') // conectando | chamada | saiu | erro
  const [erro, setErro] = useState('')
  const [detalhe, setDetalhe] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [encerrando, setEncerrando] = useState(false)

  useEffect(() => {
    let frame = null
    let cancelado = false
    setEstado('conectando')
    setErro('')
    setDetalhe('')

    ;(async () => {
      const { data, error } = await supabase.functions.invoke('daily-sala', { body: { agendamento_id: sala.id } })
      if (cancelado) return
      if (error || !data?.url) {
        setErro(error ? await mensagemDaSala(error) : PADRAO)
        return setEstado('erro')
      }
      try {
        // O SDK de vídeo é pesado: só é baixado quando alguém realmente entra numa consulta
        const { default: Daily } = await import('@daily-co/daily-js')
        if (cancelado) return
        frame = Daily.createFrame(alvo.current, {
          showLeaveButton: true,
          showFullscreenButton: true,
          iframeStyle: { width: '100%', height: '100%', border: '0' },
        })
        // Se deu erro, "left-meeting" vem logo depois: não pode esconder a mensagem de erro
        frame.on('left-meeting', () => setEstado((atual) => (atual === 'erro' ? atual : 'saiu')))
        frame.on('error', (e) => { console.error('Daily error', e); setErro(PADRAO); setDetalhe(detalheDoErro(e)); setEstado('erro') })
        frame.on('camera-error', (e) => console.warn('Daily camera-error', e))
        setEstado('chamada')
        await frame.join({ url: data.url, token: data.token })
      } catch (e) {
        console.error('Daily join falhou', e)
        if (!cancelado) { setErro(PADRAO); setDetalhe(detalheDoErro(e)); setEstado('erro') }
      }
    })()

    return () => {
      cancelado = true
      Promise.resolve(frame?.destroy()).catch(() => {})
    }
  }, [sala.id, tentativa])

  async function encerrar() {
    setErro('')
    setEncerrando(true)
    const { error } = await supabase.rpc('encerrar_consulta', { p_id: sala.id })
    setEncerrando(false)
    if (error) return setErro(mensagemDeErro(error))
    onSair()
  }

  const medico = sala.papel === 'medico'

  return (
    <div className="sala">
      <header className="sala-topo">
        <button className="sala-voltar" onClick={onSair} aria-label="Sair da sala e voltar ao app"><ArrowLeft size={20} /></button>
        <div>
          <strong>{sala.titulo}</strong>
          {sala.subtitulo && <small>{sala.subtitulo}</small>}
        </div>
      </header>

      <div className="sala-corpo">
        <div ref={alvo} className={`sala-video ${estado === 'saiu' || estado === 'erro' ? 'oculto' : ''}`} />

        {estado === 'conectando' && <p className="sala-msg" role="status">Preparando a sala…</p>}

        {estado === 'erro' && (
          <div className="sala-painel">
            <p role="alert">{erro}</p>
            {detalhe && <small className="sala-detalhe">Detalhe técnico: {detalhe}</small>}
            <button className="btn" onClick={() => setTentativa((t) => t + 1)}><RotateCcw size={16} /> Tentar de novo</button>
            <button className="btn sec" onClick={onSair}>Voltar ao app</button>
          </div>
        )}

        {estado === 'saiu' && (
          <div className="sala-painel">
            <CheckCircle2 size={40} />
            <h2>Você saiu da consulta</h2>
            {erro && <p role="alert">{erro}</p>}
            <button className="btn" onClick={() => setTentativa((t) => t + 1)}><RotateCcw size={16} /> Entrar de novo</button>
            {medico && (
              <button className="btn verde" onClick={encerrar} disabled={encerrando}>
                {encerrando ? 'Encerrando…' : 'Encerrar e marcar como realizada'}
              </button>
            )}
            <button className="btn sec" onClick={onSair}>Voltar ao app</button>
          </div>
        )}
      </div>
    </div>
  )
}
