import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { GameState } from '../shared/types.ts';
import { join, savedLook, socket, token } from './socket.ts';
import type { Look } from '../shared/avatar.ts';
import { HAIR_COLORS, HAIR_STYLES, OUTFITS, SKIN } from '../shared/avatar.ts';
import { Character } from './Character.tsx';
import { Office } from './Office.tsx';
import { PhasePanel } from './PhasePanel.tsx';
import { Chat } from './Chat.tsx';
import { Report } from './Report.tsx';
import { Voice } from './Voice.tsx';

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
            <LookEditor look={me.look} name={me.name}>
              <Voice state={state} me={me} />
            </LookEditor>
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
  const [look, setLook] = useState<Look>(savedLook);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <main className="center">
      <form
        className="card join"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(await join(name, look));
          setBusy(false);
        }}
      >
        <h2>Entra a la oficina</h2>
        <p>Arma tu personaje. Te vas a mover con las flechas o W A S D.</p>
        <div className="join-body">
          <div className="preview">
            <Character look={look} />
          </div>
          <div className="join-fields">
            <label htmlFor="name">Tu nombre</label>
            <input id="name" value={name} maxLength={20} required autoFocus onChange={(e) => setName(e.target.value)} />
            <LookPickers look={look} onChange={setLook} />
          </div>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {full && <p className="error">La oficina está llena por ahora.</p>}
        <button className="primary" disabled={busy || !name.trim()}>
          {busy ? 'Entrando…' : 'Entrar a la oficina'}
        </button>
      </form>
    </main>
  );
}

// Se puede cambiar el personaje en cualquier fase; el cambio se ve al instante para todos.
function LookEditor({ look, name, children }: { look: Look; name: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const change = (l: Look) => {
    localStorage.setItem('impulsa-look', JSON.stringify(l));
    socket.emit('look', l);
  };
  return (
    <>
      <div className="card me-card">
        <div className="me-face"><Character look={look} /></div>
        <strong className="me-name">{name}</strong>
        <button onClick={() => dialog.current?.showModal()}>Editar mi personaje</button>
        {children}
      </div>
      <dialog ref={dialog} className="card look-dialog" aria-labelledby="look-title">
        <h2 id="look-title">Tu personaje</h2>
        <div className="join-body">
          <div className="preview"><Character look={look} /></div>
          <div className="join-fields"><LookPickers look={look} onChange={change} /></div>
        </div>
        <form method="dialog"><button className="primary">Listo</button></form>
      </dialog>
    </>
  );
}

export function LookPickers({ look, onChange }: { look: Look; onChange: (l: Look) => void }) {
  const set = (k: keyof Look) => (v: number) => onChange({ ...look, [k]: v });
  return (
    <>
      <Picker legend="Piel" name="skin" options={SKIN} value={look.skin} onChange={set('skin')} />
      <Picker legend="Peinado" name="hair" options={HAIR_STYLES.map((n) => ({ name: n }))} value={look.hair} onChange={set('hair')} />
      <Picker legend="Color de pelo" name="hairColor" options={HAIR_COLORS} value={look.hairColor} onChange={set('hairColor')} />
      <Picker legend="Ropa" name="outfit" options={OUTFITS} value={look.outfit} onChange={set('outfit')} />
    </>
  );
}

type PickerProps = { legend: string; name: string; options: { name: string; color?: string }[]; value: number; onChange: (v: number) => void };

function Picker({ legend, name, options, value, onChange }: PickerProps) {
  return (
    <fieldset className="picker">
      <legend>{legend}</legend>
      {options.map((o, i) => (
        <label key={o.name} className="opt" title={o.name}>
          <input type="radio" className="sr-only" name={name} checked={value === i} onChange={() => onChange(i)} />
          {o.color ? (
            <>
              <span className="swatch" style={{ background: o.color }} aria-hidden="true" />
              <span className="sr-only">{o.name}</span>
            </>
          ) : (
            <span className="chip">{o.name}</span>
          )}
        </label>
      ))}
    </fieldset>
  );
}
