import { LiveKitRoom, VideoConference } from '@livekit/components-react'
import '@livekit/components-styles'

// Sala de vídeo (LiveKit). Fica num arquivo separado para só ser baixada ao entrar numa consulta.
export default function SalaLiveKit({ url, token, onSair, onErro }) {
  return (
    <LiveKitRoom
      serverUrl={url}
      token={token}
      connect
      audio
      video
      data-lk-theme="default"
      style={{ height: '100%' }}
      onDisconnected={onSair}
      onError={onErro}
      onMediaDeviceFailure={(falha) => console.warn('Câmera/microfone indisponível:', falha)}
    >
      <VideoConference />
    </LiveKitRoom>
  )
}
