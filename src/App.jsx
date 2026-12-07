import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Auth from './Auth'
import NovaSenha from './NovaSenha'
import Termo, { VERSAO_TERMO } from './Termo'
import Shell from './Shell'
import { Carregando } from './Logo'

export default function App() {
  const [session, setSession] = useState(undefined)
  const [aceito, setAceito] = useState(null)
  const [aviso, setAviso] = useState('')
  const [recuperando, setRecuperando] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') setRecuperando(true)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return setAceito(null)
    // Médicos são profissionais cadastrados pela equipe: não passam pelo termo de paciente
    Promise.all([
      supabase.from('profiles').select('papel').eq('id', session.user.id).single(),
      supabase.from('consentimentos').select('id').eq('versao', VERSAO_TERMO).is('revogado_em', null).limit(1),
    ]).then(([perfil, consentimento]) => setAceito(perfil.data?.papel === 'medico' || !!consentimento.data?.length))
  }, [session])

  const recusar = async () => {
    setAviso('Sem aceitar o termo não é possível usar o app. Precisamos do seu consentimento para tratar seus dados de saúde.')
    await supabase.auth.signOut()
  }

  if (session === undefined || (session && aceito === null)) return <Carregando />
  if (!session) return <Auth aviso={aviso} />
  if (recuperando) return <NovaSenha onConcluir={() => setRecuperando(false)} />
  if (!aceito) return <Termo userId={session.user.id} onAceitar={() => setAceito(true)} onRecusar={recusar} />
  return <Shell user={session.user} />
}
