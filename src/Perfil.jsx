import { useEffect, useState } from 'react'
import { LogOut, Download, KeyRound, ShieldCheck, Trash2, Pencil } from 'lucide-react'
import { supabase } from './supabase'
import { VERSAO_TERMO } from './Termo'

const soDigitos = (v) => v.replace(/\D/g, '')
const cpfMascarado = (v = '') => {
  const c = soDigitos(v)
  return c.length === 11 ? `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**` : '—'
}
const mascaraTel = (v) => {
  const d = soDigitos(v).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return d.replace(/(\d{2})(\d+)/, '($1) $2')
  if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d+)/, '($1) $2-$3')
  return d.replace(/(\d{2})(\d{5})(\d+)/, '($1) $2-$3')
}
const dataBR = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '—')
const dataHoraBR = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '—')

function Msg({ m }) {
  if (!m) return null
  return <p className={m.tipo === 'erro' ? 'erro' : 'ok'} role={m.tipo === 'erro' ? 'alert' : 'status'}>{m.texto}</p>
}

export default function Perfil({ user, nome, papel, onSalvou }) {
  const medico = papel === 'medico'
  const [dados, setDados] = useState(null)
  const [consentimento, setConsentimento] = useState(null)
  const [aberto, setAberto] = useState('') // dados | senha | revogar | excluir
  const alternar = (k) => setAberto(aberto === k ? '' : k)

  async function carregar() {
    const [p, c] = await Promise.all([
      supabase.from('profiles').select('nome,cpf,data_nascimento,telefone').eq('id', user.id).single(),
      supabase.from('consentimentos').select('versao,aceito_em').is('revogado_em', null).order('aceito_em', { ascending: false }).limit(1),
    ])
    setDados(p.data ?? null)
    setConsentimento(c.data?.[0] ?? null)
  }
  useEffect(() => { carregar() }, [user.id])

  return (
    <>
      <h1>Meu perfil</h1>
      <section className="perfil">
        <span className="avatar" aria-hidden="true">{nome.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
        <div><strong>{nome}</strong><br /><small>{user.email}</small></div>
      </section>

      {!medico && (
        <>
          <h2 className="titulo">Dados pessoais</h2>
          <section className="painel">
            <dl className="dados">
              <div><dt>CPF</dt><dd>{cpfMascarado(dados?.cpf)}</dd></div>
              <div><dt>Nascimento</dt><dd>{dados ? dataBR(dados.data_nascimento + 'T12:00:00') : '—'}</dd></div>
              <div><dt>Telefone</dt><dd>{dados?.telefone || '—'}</dd></div>
            </dl>
            <button className="mini" aria-expanded={aberto === 'dados'} onClick={() => alternar('dados')}><Pencil size={14} /> Editar dados</button>
            {aberto === 'dados' && dados && <EditarDados dados={dados} onSalvo={(n) => { carregar(); onSalvou?.(n); setAberto('') }} />}
          </section>
        </>
      )}

      <h2 className="titulo">Segurança</h2>
      <section className="painel">
        <button className="mini" aria-expanded={aberto === 'senha'} onClick={() => alternar('senha')}><KeyRound size={14} /> Trocar senha</button>
        {aberto === 'senha' && <TrocarSenha onConcluir={() => setAberto('')} />}
      </section>

      {!medico && (
        <>
          <h2 className="titulo">Privacidade e LGPD</h2>
          <section className="painel">
            <p className="linha"><ShieldCheck size={18} />
              {consentimento
                ? <span>Termo v{consentimento.versao} aceito em {dataHoraBR(consentimento.aceito_em)}.</span>
                : <span>Nenhum consentimento ativo.</span>}
            </p>
            <BaixarDados user={user} />
            <button className="mini" aria-expanded={aberto === 'revogar'} onClick={() => alternar('revogar')}>Revogar consentimento</button>
            {aberto === 'revogar' && <Revogar />}
          </section>

          <h2 className="titulo">Zona de perigo</h2>
          <section className="painel perigo">
            <button className="mini perigo-btn" aria-expanded={aberto === 'excluir'} onClick={() => alternar('excluir')}><Trash2 size={14} /> Excluir minha conta</button>
            {aberto === 'excluir' && <Excluir />}
          </section>
        </>
      )}

      <button className="btn sair" onClick={() => supabase.auth.signOut()}><LogOut size={16} /> Sair da conta</button>
      <p className="versao-app"><small>AgendaSaúde · termo v{VERSAO_TERMO}</small></p>
    </>
  )
}

function EditarDados({ dados, onSalvo }) {
  const [f, setF] = useState({ nome: dados.nome, telefone: dados.telefone, nascimento: dados.data_nascimento })
  const [msg, setMsg] = useState(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    setMsg(null)
    if (f.nome.trim().length < 3) return setMsg({ tipo: 'erro', texto: 'Informe seu nome completo.' })
    if (soDigitos(f.telefone).length < 10) return setMsg({ tipo: 'erro', texto: 'Telefone inválido. Use DDD + número.' })
    setSalvando(true)
    const { error } = await supabase.rpc('atualizar_perfil', { p_nome: f.nome, p_telefone: f.telefone, p_nascimento: f.nascimento })
    setSalvando(false)
    if (error) return setMsg({ tipo: 'erro', texto: 'Não foi possível salvar. Confira os dados e tente de novo.' })
    onSalvo(f.nome.trim())
  }

  return (
    <form onSubmit={salvar} className="form-perfil">
      <label className="campo">Nome completo
        <input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} autoComplete="name" required />
      </label>
      <label className="campo">Telefone
        <input value={f.telefone} onChange={(e) => setF({ ...f, telefone: mascaraTel(e.target.value) })} type="tel" autoComplete="tel" required />
      </label>
      <label className="campo">Data de nascimento
        <input value={f.nascimento} onChange={(e) => setF({ ...f, nascimento: e.target.value })} type="date" required />
      </label>
      <p><small>O CPF não pode ser alterado. Para corrigi-lo, fale com a equipe.</small></p>
      <Msg m={msg} />
      <button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar alterações'}</button>
    </form>
  )
}

function TrocarSenha({ onConcluir }) {
  const [senha, setSenha] = useState('')
  const [confirma, setConfirma] = useState('')
  const [msg, setMsg] = useState(null)
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    setMsg(null)
    if (senha.length < 8) return setMsg({ tipo: 'erro', texto: 'A senha precisa ter pelo menos 8 caracteres.' })
    if (senha !== confirma) return setMsg({ tipo: 'erro', texto: 'As senhas não são iguais.' })
    setSalvando(true)
    const { error } = await supabase.auth.updateUser({ password: senha })
    setSalvando(false)
    if (error) return setMsg({ tipo: 'erro', texto: 'Não foi possível trocar a senha. Saia e entre de novo, ou use "Esqueci minha senha".' })
    setMsg({ tipo: 'ok', texto: 'Senha alterada com sucesso.' })
    setSenha(''); setConfirma('')
    setTimeout(onConcluir, 1800)
  }

  return (
    <form onSubmit={salvar} className="form-perfil">
      <label className="campo">Nova senha
        <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="new-password" required />
      </label>
      <label className="campo">Repita a nova senha
        <input type="password" value={confirma} onChange={(e) => setConfirma(e.target.value)} autoComplete="new-password" required />
      </label>
      <Msg m={msg} />
      <button className="btn" disabled={salvando}>{salvando ? 'Salvando…' : 'Trocar senha'}</button>
    </form>
  )
}

function BaixarDados({ user }) {
  const [msg, setMsg] = useState(null)
  const [baixando, setBaixando] = useState(false)

  async function baixar() {
    setMsg(null); setBaixando(true)
    const [perfil, consentimentos, agendamentos, registros] = await Promise.all([
      supabase.from('profiles').select('nome,cpf,data_nascimento,telefone,created_at').eq('id', user.id).single(),
      supabase.from('consentimentos').select('versao,aceito_em,revogado_em').order('aceito_em'),
      supabase.from('agendamentos').select('id,status,criado_em,cancelado_em,horarios(inicio,unidades(nome,endereco),especialidades(nome))').order('criado_em'),
      supabase.from('registros_saude').select('tipo,titulo,data,local,observacao,criado_em').order('data'),
    ])
    setBaixando(false)
    if (perfil.error || consentimentos.error || agendamentos.error || registros.error) {
      return setMsg({ tipo: 'erro', texto: 'Não foi possível reunir seus dados agora. Tente de novo.' })
    }
    const arquivo = {
      gerado_em: new Date().toISOString(),
      email: user.email,
      perfil: perfil.data,
      consentimentos: consentimentos.data,
      agendamentos: agendamentos.data,
      registros_saude: registros.data,
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(arquivo, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'meus-dados-agendasaude.json'
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMsg({ tipo: 'ok', texto: 'Arquivo gerado.' })
  }

  return (
    <>
      <button className="mini" onClick={baixar} disabled={baixando}><Download size={14} /> {baixando ? 'Reunindo dados…' : 'Baixar meus dados'}</button>
      <Msg m={msg} />
    </>
  )
}

function Revogar() {
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function revogar() {
    setMsg(null); setEnviando(true)
    const { error } = await supabase.rpc('revogar_consentimento')
    if (error) { setEnviando(false); return setMsg({ tipo: 'erro', texto: 'Não foi possível revogar. Tente de novo.' }) }
    await supabase.auth.signOut()
  }

  return (
    <div className="confirmacao">
      <p>Ao revogar, você será desconectado e só poderá usar o app de novo aceitando o termo outra vez. Seus dados continuam guardados; para apagá-los, use "Excluir minha conta".</p>
      <Msg m={msg} />
      <button className="btn sair" onClick={revogar} disabled={enviando}>{enviando ? 'Revogando…' : 'Confirmar revogação'}</button>
    </div>
  )
}

function Excluir() {
  const [texto, setTexto] = useState('')
  const [msg, setMsg] = useState(null)
  const [enviando, setEnviando] = useState(false)

  async function excluir() {
    setMsg(null); setEnviando(true)
    const { error } = await supabase.rpc('excluir_minha_conta')
    if (error) { setEnviando(false); return setMsg({ tipo: 'erro', texto: 'Não foi possível excluir a conta. Tente de novo.' }) }
    await supabase.auth.signOut()
  }

  return (
    <div className="confirmacao">
      <p>Isso apaga <strong>definitivamente</strong> sua conta, seu histórico, seus agendamentos e seus registros. Não dá para desfazer. Se quiser uma cópia, baixe seus dados antes.</p>
      <label className="campo">Digite EXCLUIR para confirmar
        <input value={texto} onChange={(e) => setTexto(e.target.value)} autoCapitalize="characters" autoComplete="off" />
      </label>
      <Msg m={msg} />
      <button className="btn sair" onClick={excluir} disabled={texto.trim().toUpperCase() !== 'EXCLUIR' || enviando}>{enviando ? 'Excluindo…' : 'Excluir minha conta'}</button>
    </div>
  )
}
