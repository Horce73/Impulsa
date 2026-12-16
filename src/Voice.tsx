import { useEffect, useRef, useState } from 'react';
import { Room, RoomEvent, type RemoteTrack } from 'livekit-client';
import type { GameState, Player } from '../shared/types.ts';
import { roomAt } from '../shared/types.ts';
import { socket } from './socket.ts';

type Status = { kind: 'conectando' } | { kind: 'lista' } | { kind: 'error'; text: string };

// Voz por sala: todos entran a la misma sala de LiveKit, pero cada navegador
// solo se suscribe al audio de quienes están en su misma sala del mapa.
export function Voice({ state, me }: { state: GameState; me: Player }) {
  const room = useRef<Room | null>(null);
  const [status, setStatus] = useState<Status>({ kind: 'conectando' });
  const [mic, setMic] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [canPlay, setCanPlay] = useState(true);

  // Quién está en mi sala; lo lee también el evento de LiveKit, que no ve el estado de React.
  const hear = useRef<(identity: string) => boolean>(() => false);
  hear.current = (identity) => {
    const p = state.players.find((x) => x.id === identity);
    return !!p && p.online && roomAt(p.x, p.y) === roomAt(me.x, me.y);
  };

  const sync = () => {
    for (const p of room.current?.remoteParticipants.values() ?? []) {
      for (const pub of p.audioTrackPublications.values()) {
        const on = hear.current(p.identity);
        if (pub.isDesired !== on) pub.setSubscribed(on); // solo avisa a LiveKit cuando cambia la sala
        // LiveKit tarda en soltar la pista al desuscribirse, así que el audio se corta aquí mismo.
        if (!on) pub.track?.detach().forEach((el) => el.remove());
        else if (pub.track && !pub.track.attachedElements.length) document.body.append(pub.track.attach());
      }
    }
  };

  useEffect(() => {
    let gone = false;
    const r = new Room();
    room.current = r;
    r.on(RoomEvent.TrackPublished, sync)
      .on(RoomEvent.ParticipantConnected, sync)
      .on(RoomEvent.TrackSubscribed, sync)
      .on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => track.detach().forEach((el) => el.remove()))
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setCanPlay(r.canPlaybackAudio));

    socket.emit('voz', async (res: { error?: string; url?: string; token?: string }) => {
      if (gone) return;
      if (res.error || !res.url || !res.token) return setStatus({ kind: 'error', text: res.error ?? 'No se pudo conectar la voz.' });
      try {
        await r.connect(res.url, res.token, { autoSubscribe: false });
      } catch {
        if (!gone) setStatus({ kind: 'error', text: 'No se pudo conectar la voz. Recarga la página para reintentar.' });
        return;
      }
      if (gone) return r.disconnect();
      setStatus({ kind: 'lista' });
      setCanPlay(r.canPlaybackAudio);
      sync();
      await toggle(true);
    });
    return () => {
      gone = true;
      r.disconnect();
      room.current = null;
    };
  }, []);

  // Al moverse entre salas cambia a quién se escucha.
  useEffect(sync, [state]);

  // Si el servidor se reinició, vuelve a avisar el estado del micrófono.
  useEffect(() => {
    if (status.kind === 'lista' && me.mic !== mic) socket.emit('mic', mic);
  }, [status.kind, me.mic, mic]);

  async function toggle(on: boolean) {
    const r = room.current;
    if (!r) return;
    try {
      await r.localParticipant.setMicrophoneEnabled(on);
      setMicError(null);
    } catch {
      on = false;
      setMicError('El navegador no dio permiso al micrófono. Actívalo desde el candado de la barra de direcciones y recarga. Igual puedes escuchar.');
    }
    setMic(on);
    socket.emit('mic', on);
  }

  if (status.kind === 'conectando') return <p className="me-voice hint" role="status">Conectando la voz…</p>;
  if (status.kind === 'error') return <p className="me-voice hint" role="status">Sin voz: {status.text}</p>;
  return (
    <div className="me-voice">
      <button className={mic ? '' : 'muted'} onClick={() => toggle(!mic)}>
        {mic ? 'Silenciarme' : 'Activar micrófono'}
      </button>
      <span className="hint" role="status">{mic ? 'Te oyen en tu sala.' : 'Estás silenciado.'}</span>
      {!canPlay && <button className="primary" onClick={() => room.current?.startAudio()}>Activar el audio</button>}
      {micError && <p className="error" role="alert">{micError}</p>}
    </div>
  );
}
