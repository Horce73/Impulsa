import { useState } from 'react';
import type { GameState, Player, Task } from '../shared/types.ts';
import { ESTADOS, MEETING_ROOM, roomAt } from '../shared/types.ts';
import { socket } from './socket.ts';
import { clock, LookPickers } from './App.tsx';
import type { Look } from '../shared/avatar.ts';

type Props = { state: GameState; me: Player; now: number };

export function PhasePanel(props: Props) {
  const { state } = props;
  return (
    <section className="card panel" aria-labelledby="panel-title">
      {state.phase === 'lobby' && <Lobby {...props} />}
      {state.phase === 'votacion' && <Vote {...props} />}
      {state.phase === 'trabajo' && <Work {...props} />}
      {state.phase === 'reporte' && (
        <>
          <h2 id="panel-title">Partida terminada</h2>
          <p>Revisen el reporte de coaching y coméntenlo en equipo antes de jugar otra vez.</p>
          <button className="primary" onClick={() => socket.emit('reset')}>Jugar una nueva partida</button>
        </>
      )}
      {(state.phase === 'votacion' || state.phase === 'trabajo') && (
        <>
          {props.me.perfil && (
            <div className="profile">
              <h3>Tu perfil secreto: {props.me.perfil.nombre}</h3>
              <p>{props.me.perfil.instrucciones}</p>
            </div>
          )}
          <Stress me={props.me} />
        </>
      )}
      {state.phase !== 'reporte' && <Estado me={props.me} />}
    </section>
  );
}

function Lobby({ state, me }: Props) {
  const changeLook = (look: Look) => {
    localStorage.setItem('impulsa-look', JSON.stringify(look));
    socket.emit('look', look);
  };
  const online = state.players.filter((p) => p.online);
  return (
    <>
      <h2 id="panel-title">{state.scenario.titulo}</h2>
      {state.scenarios.length > 1 && (
        <div className="field">
          <label htmlFor="scenario">Escenario</label>
          <select id="scenario" value={state.scenario.id} onChange={(e) => socket.emit('scenario', e.target.value)}>
            {state.scenarios.map((s) => <option key={s.id} value={s.id}>{s.titulo}</option>)}
          </select>
        </div>
      )}
      <p>{state.scenario.intro}</p>
      <p>En la oficina ({online.length}): {online.map((p) => p.name).join(', ')}</p>
      <button className="primary" disabled={online.length < 2} onClick={() => socket.emit('start')}>
        Empezar el escenario
      </button>
      {online.length < 2 && <p className="hint">Hacen falta al menos 2 personas para empezar.</p>}
      <details className="edit-look">
        <summary>Cambiar mi personaje</summary>
        <div className="join-fields">
          <LookPickers look={me.look} onChange={changeLook} />
        </div>
      </details>
    </>
  );
}

function Vote({ state, me }: Props) {
  const [error, setError] = useState<string | null>(null);
  const inRoom = roomAt(me.x, me.y) === MEETING_ROOM;
  const count = (id: string) => state.players.filter((p) => p.vote === id).length;
  const voted = state.players.filter((p) => p.vote).length;
  return (
    <>
      <h2 id="panel-title">{state.scenario.votacion.pregunta}</h2>
      {!inRoom && <p className="banner">Ve a la {MEETING_ROOM} para poder votar.</p>}
      <p className="hint">Han votado {voted} de {state.players.length}. Pueden conversar por el chat antes de decidir.</p>
      <ul className="list">
        {state.players.map((p) => (
          <li key={p.id}>
            <button
              className={me.vote === p.id ? 'choice chosen' : 'choice'}
              aria-pressed={me.vote === p.id}
              disabled={!inRoom}
              onClick={() => socket.emit('vote', p.id, (r: { error: string | null }) => setError(r.error))}
            >
              <span>{p.name}{p.id === me.id && ' (tú)'}</span>
              <span className="count">{count(p.id)} votos</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

const STATUS: Record<Task['status'], string> = { libre: 'Sin asignar', asignada: 'Asignada, falta aceptar', aceptada: 'En curso', hecha: 'Hecha' };

function Work({ state, me, now }: Props) {
  const leader = state.players.find((p) => p.id === state.leaderId);
  const isLeader = me.id === state.leaderId;
  const event = state.events.at(-1);
  const name = (id?: string) => state.players.find((p) => p.id === id)?.name ?? 'nadie';
  return (
    <>
      <h2 id="panel-title">Tareas del equipo</h2>
      <p className="hint">
        {leader ? <>Coordina <strong>{leader.name}</strong>{isLeader && ' (tú): asigna cada tarea a alguien del equipo.'}</> : 'El equipo no tiene líder.'}
      </p>
      {event && (
        <div className="banner banner-event" role="status">
          <strong>Imprevisto: {event.titulo}</strong>
          <p>{event.texto}</p>
        </div>
      )}
      <ul className="list">
        {state.tasks.map((t) => {
          const left = t.deadline - now;
          const late = t.status !== 'hecha' && left < 0;
          return (
            <li key={t.id} className={`task${t.status === 'hecha' ? ' done' : ''}`}>
              <div className="task-head">
                <strong>{t.titulo}{t.fromEvent && ' (nueva)'}</strong>
                <span className={late ? 'late' : 'hint'}>
                  {t.status === 'hecha' ? (t.doneAt! <= t.deadline ? 'a tiempo' : 'con atraso') : late ? `atrasada ${clock(-left)}` : `plazo ${clock(left)}`}
                </span>
              </div>
              <p className="hint">{STATUS[t.status]}{t.assignee && ` · ${name(t.assignee)}`}</p>
              {isLeader && t.status !== 'hecha' && (
                <>
                  <label className="sr-only" htmlFor={`a-${t.id}`}>Asignar "{t.titulo}" a</label>
                  <select id={`a-${t.id}`} value={t.assignee ?? ''} onChange={(e) => socket.emit('assign', t.id, e.target.value)}>
                    <option value="" disabled>Asignar a…</option>
                    {state.players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </>
              )}
              {t.assignee === me.id && t.status === 'asignada' && <button onClick={() => socket.emit('accept', t.id)}>Aceptar tarea</button>}
              {t.assignee === me.id && t.status === 'aceptada' && <button onClick={() => socket.emit('complete', t.id)}>Marcar como hecha</button>}
            </li>
          );
        })}
      </ul>
      {isLeader && <button className="quiet" onClick={() => confirm('¿Terminar la partida y ver el reporte?') && socket.emit('finish')}>Terminar la partida</button>}
    </>
  );
}

export const LEVELS = ['Tranquilo', 'Bien', 'Presionado', 'Estresado', 'Al límite'];

function Estado({ me }: { me: Player }) {
  return (
    <fieldset className="stress">
      <legend>Tu estado (lo ven todos sobre tu personaje)</legend>
      {ESTADOS.map((label, i) => (
        <label key={label}>
          <input type="radio" name="estado" checked={me.estado === i} onChange={() => socket.emit('estado', i)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function Stress({ me }: { me: Player }) {
  return (
    <fieldset className="stress">
      <legend>¿Cuánto estrés sientes ahora? (lo ven todos)</legend>
      {LEVELS.map((label, i) => (
        <label key={label}>
          <input type="radio" name="stress" checked={me.stress === i + 1} onChange={() => socket.emit('stress', i + 1)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
