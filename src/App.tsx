import { useEffect, useState } from 'react';
import type { GameState } from '../shared/types.ts';
import { join, socket, token } from './socket.ts';
import { Office } from './Office.tsx';
import { PhasePanel } from './PhasePanel.tsx';
import { Chat } from './Chat.tsx';
import { Report } from './Report.tsx';

export function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const PHASE_LABEL = { lobby: 'Esperando al equipo', votacion: 'Elección de líder', trabajo: 'Trabajo en equipo', reporte: 'Reporte de coaching' };

export function App() {
  const [state, setState] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(socket.connected);
  const now = useNow();

  useEffect(() => {
    const onState = (s: GameState) => setState(s);
    const on = () => setConnected(true);
    const off = () => setConnected(false);
    socket.on('state', onState);
    socket.on('connect', on);
    socket.on('disconnect', off);
    socket.connect();
    return () => {
      socket.off('state', onState);
      socket.off('connect', on);
      socket.off('disconnect', off);
    };
  }, []);

  const me = state?.players.find((p) => p.id === token);

  return (
    <>
      <header className="top">
        <h1>Impulsa</h1>
        {state && (
          <p className="top-scenario">
            Escenario: <strong>{state.scenario.titulo}</strong> · {PHASE_LABEL[state.phase]}
            {state.phaseEndsAt && <span className="top-clock"> · quedan {clock(state.phaseEndsAt - now)}</span>}
          </p>
        )}
      </header>
      {!connected && state && <p className="banner banner-error" role="alert">Sin conexión con la oficina. Reintentando…</p>}
      {!state ? (
        <main className="center">
          <p>{connected ? 'Cargando la oficina…' : 'Conectando con la oficina…'}</p>
        </main>
      ) : !me ? (
        <JoinForm full={state.players.length >= 15} />
      ) : (
        <main className="layout">
          <section className="stage" aria-label={state.phase === 'reporte' ? 'Reporte' : 'Oficina'}>
            {state.phase === 'reporte' && state.report ? <Report report={state.report} /> : <Office state={state} me={me} now={now} />}
          </section>
          <aside className="side">
            <PhasePanel state={state} me={me} now={now} />
            <Chat state={state} />
          </aside>
        </main>
      )}
    </>
  );
}

function JoinForm({ full }: { full: boolean }) {
  const [name, setName] = useState(localStorage.getItem('impulsa-name') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <main className="center">
      <form
        className="card join"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(await join(name));
          setBusy(false);
        }}
      >
        <h2>Entra a la oficina</h2>
        <p>Vas a trabajar con tu equipo en una oficina virtual. Muévete con las flechas o W A S D.</p>
        <label htmlFor="name">Tu nombre</label>
        <input id="name" value={name} maxLength={20} required autoFocus onChange={(e) => setName(e.target.value)} />
        {error && <p className="error" role="alert">{error}</p>}
        {full && <p className="error">La oficina está llena por ahora.</p>}
        <button className="primary" disabled={busy || !name.trim()}>
          {busy ? 'Entrando…' : 'Entrar a la oficina'}
        </button>
      </form>
    </main>
  );
}
