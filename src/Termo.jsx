import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { supabase } from './supabase'
import Logo from './Logo'

export const VERSAO_TERMO = '1.1'

export default function Termo({ userId, onAceitar, onRecusar }) {
  const [lido, setLido] = useState(false)
  const [erro, setErro] = useState('')

  async function aceitar() {
    const { error } = await supabase.from('consentimentos').insert({ user_id: userId, versao: VERSAO_TERMO })
    if (error) return setErro('Não foi possível registrar o aceite. Tente de novo.')
    onAceitar()
  }

  return (
    <main className="tela">
      <Logo tamanho="pequena" />
      <p className="eyebrow">Seus dados, sua escolha · versão {VERSAO_TERMO}</p>
      <h1>Termo de consentimento</h1>
      <div className="aviso-verde"><ShieldCheck size={18} /> Dados de saúde são sensíveis pela LGPD.</div>

      <section className="termo">
        <h2>Quais dados usamos</h2>
        <p>Nome, CPF, data de nascimento, telefone, e-mail e informações dos seus atendimentos, exames e vacinas. Nas teleconsultas, também a sua imagem e a sua voz durante a chamada.</p>
        <h2>Para que usamos</h2>
        <p>Somente para agendar consultas, realizar teleconsultas por vídeo, mostrar seu histórico e enviar lembretes. Não vendemos nem compartilhamos seus dados.</p>
        <h2>Teleconsulta</h2>
        <p>As consultas médicas acontecem por videochamada dentro do app, com o médico do horário que você escolheu. A chamada <strong>não é gravada</strong>. O áudio e o vídeo passam por um serviço de videochamada contratado (LiveKit), que pode processar a transmissão em servidores fora do Brasil, apenas enquanto a consulta acontece. A sala só abre para você e para o seu médico, perto do horário marcado.</p>
        <h2>Seus direitos</h2>
        <p>Você pode consultar, corrigir ou pedir a exclusão dos seus dados e retirar este consentimento quando quiser.</p>
      </section>

      <label className="check">
        <input type="checkbox" checked={lido} onChange={(e) => setLido(e.target.checked)} />
        Li e aceito o termo de uso dos meus dados.
      </label>
      {erro && <p className="erro" role="alert">{erro}</p>}

      <button className="btn" disabled={!lido} onClick={aceitar}>Aceitar e continuar</button>
      <button className="link" onClick={onRecusar}>Não aceito</button>
    </main>
  )
}
