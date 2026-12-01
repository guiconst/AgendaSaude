import { lazy, Suspense, useEffect, useState } from 'react'
import { ArrowLeft, RotateCcw, CheckCircle2 } from 'lucide-react'
import { supabase } from './supabase'
import { mensagemDeErro } from './agendamentos'

// O SDK de vídeo é pesado: só é baixado quando alguém realmente entra numa consulta
const SalaLiveKit = lazy(() => import('./SalaLiveKit'))

const PADRAO = 'Não foi possível abrir a sala. Tente de novo.'
const ERROS_SALA = {
  cedo_demais: 'Ainda não está na hora. A sala abre 10 minutos antes do horário da consulta.',
  fora_da_janela: 'O tempo para entrar nessa consulta já passou.',
  sem_permissao: 'Você não faz parte dessa consulta.',
  status_invalido: 'Essa consulta não está mais ativa.',
  servidor_sem_chave: 'O serviço de vídeo ainda não está configurado. Avise a equipe.',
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

const detalheDoErro = (e) => [e?.name, e?.message].filter(Boolean).join(': ') || 'sem detalhe'

// sala = { id, titulo, subtitulo, papel: 'paciente' | 'medico' }
export default function Teleconsulta({ sala, onSair }) {
  const [estado, setEstado] = useState('conectando') // conectando | chamada | saiu | erro
  const [acesso, setAcesso] = useState(null) // { url, token }
  const [erro, setErro] = useState('')
  const [detalhe, setDetalhe] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [encerrando, setEncerrando] = useState(false)

  // Pede à Edge Function a autorização e o token da sala
  useEffect(() => {
    let cancelado = false
    setEstado('conectando')
    setAcesso(null)
    setErro('')
    setDetalhe('')

    supabase.functions.invoke('sala-video', { body: { agendamento_id: sala.id } }).then(async ({ data, error }) => {
      if (cancelado) return
      if (error || !data?.url || !data?.token) {
        setErro(error ? await mensagemDaSala(error) : PADRAO)
        return setEstado('erro')
      }
      setAcesso({ url: data.url, token: data.token })
      setEstado('chamada')
    })
    return () => { cancelado = true }
  }, [sala.id, tentativa])

  // Se deu erro, a desconexão vem logo depois: ela não pode esconder a mensagem de erro
  const aoSair = () => setEstado((atual) => (atual === 'erro' ? atual : 'saiu'))
  const aoErrar = (e) => {
    console.error('Erro na sala de vídeo', e)
    setErro(PADRAO)
    setDetalhe(detalheDoErro(e))
    setEstado('erro')
  }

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
        {estado === 'conectando' && <p className="sala-msg" role="status">Preparando a sala…</p>}

        {estado === 'chamada' && acesso && (
          <div className="sala-video">
            <Suspense fallback={<p className="sala-msg" role="status">Carregando o vídeo…</p>}>
              <SalaLiveKit key={tentativa} url={acesso.url} token={acesso.token} onSair={aoSair} onErro={aoErrar} />
            </Suspense>
          </div>
        )}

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
