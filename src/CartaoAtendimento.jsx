import { CalendarDays, MapPin, Video, UserRound } from 'lucide-react'
import { fmtDataLonga, fmtHora } from './datas'
import { podeEntrar, useAgora } from './agendamentos'

export default function CartaoAtendimento({ ag, onEntrar, children }) {
  const { inicio, especialidades: esp, unidades: uni, medico } = ag.horarios
  const agora = useAgora()
  const online = esp.tipo === 'consulta'
  const liberado = podeEntrar(ag, agora)

  return (
    <article className="atend">
      <strong>{esp.nome}{ag.status === 'em_andamento' && <span className="selo-andamento"> Em andamento</span>}</strong>
      <span className="atend-linha"><CalendarDays size={16} /> {fmtDataLonga(inicio)}, {fmtHora(inicio)}</span>
      {online
        ? <span className="atend-linha"><Video size={16} /> Teleconsulta por vídeo, dentro do app</span>
        : uni && <span className="atend-linha"><MapPin size={16} /> {uni.nome} · {uni.endereco}</span>}
      {medico && <span className="atend-linha"><UserRound size={16} /> {medico.nome} · {medico.crm}</span>}

      {online && onEntrar && liberado && (
        <button className="btn entrar" onClick={() => onEntrar(ag)}><Video size={18} /> Entrar na consulta</button>
      )}
      {online && onEntrar && !liberado && ag.status === 'confirmado' && (
        <small className="dica-sala">O botão para entrar aparece 10 minutos antes do horário.</small>
      )}
      {children}
    </article>
  )
}
