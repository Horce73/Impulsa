import { useEffect, useRef } from 'react';
import type { GameState, Player } from '../shared/types.ts';
import { ESTADOS, MAP_H, MAP_W, ROOMS, roomAt } from '../shared/types.ts';
import { LEVELS } from './PhasePanel.tsx';
import { socket } from './socket.ts';
import { Character } from './Character.tsx';
import { FurnitureLayer } from './Furniture.tsx';

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};
const pct = (v: number, total: number) => `${(v / total) * 100}%`;

export function Office({ state, me, now }: { state: GameState; me: Player; now: number }) {
  const last = useRef(0);
  const move = (dx: number, dy: number) => {
    // Limita a ~11 pasos por segundo aunque la tecla quede apretada.
    if (Date.now() - last.current < 90) return;
    last.current = Date.now();
    socket.emit('move', dx, dy);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const dir = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!dir) return;
      e.preventDefault();
      move(...dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Burbuja con el último mensaje de cada jugador durante 6 segundos.
  const bubbles = new Map<string, string>();
  for (const m of state.chat) if (!m.system && now - m.at < 6000) bubbles.set(m.from, m.text);

  const playing = state.phase === 'votacion' || state.phase === 'trabajo';
  // Qué está haciendo: sale del juego, no lo escribe el jugador.
  const doing = (p: Player) =>
    state.phase === 'votacion' ? (p.vote ? 'Votó' : '')
    : state.phase === 'trabajo' ? (state.tasks.find((t) => t.assignee === p.id && t.status === 'aceptada')?.titulo ?? '')
    : '';
  const statusText = (p: Player) => {
    const parts = [ESTADOS[p.estado], doing(p) && `Haciendo: ${doing(p)}`, playing && `Estrés: ${LEVELS[p.stress - 1]}`];
    return parts.filter(Boolean).join(' · ');
  };

  return (
    <>
      <div className="office" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
        {ROOMS.map((r) => (
          <div key={r.name} className="room" data-room={r.name}
            style={{ left: pct(r.x, MAP_W), top: pct(r.y, MAP_H), width: pct(r.w, MAP_W), height: pct(r.h, MAP_H) }}>
            <span className="room-name">{r.name}</span>
          </div>
        ))}
        <FurnitureLayer />
        {state.players.map((p) => (
          <div key={p.id} className={`avatar${p.id === me.id ? ' me' : ''}${p.online ? '' : ' offline'}${bubbles.has(p.id) ? ' talking' : ''}`}
            style={{ left: pct(p.x, MAP_W), top: pct(p.y, MAP_H), width: pct(1, MAP_W), height: pct(1, MAP_H) }}>
            {bubbles.has(p.id) && <span className="bubble">{bubbles.get(p.id)}</span>}
            {p.online && (
              <span className={`status estado-${p.estado}`} title={statusText(p)}>
                <span className="dot" aria-hidden />
                <span className="status-text">{p.estado === 2 ? ESTADOS[2] : doing(p) || ESTADOS[p.estado]}</span>
                {playing && (
                  <span className="meter" aria-hidden>
                    {LEVELS.map((l, i) => <i key={l} className={i < p.stress ? 'on' : ''} />)}
                  </span>
                )}
              </span>
            )}
            <Character look={p.look} dir={p.dir} leader={p.id === state.leaderId} />
            <span className="tag" title={p.name}>
              {p.name}
              {p.id === state.leaderId && ' · líder'}
              {!p.online && ' (sin conexión)'}
            </span>
          </div>
        ))}
      </div>
      <div className="office-foot">
        <p>
          Estás en: <strong>{roomAt(me.x, me.y)}</strong>. Muévete con las flechas, W A S D o estos botones. Se cambia de sala por las puertas; los muebles no se atraviesan, las sillas y alfombras sí.
        </p>
        <div className="pad">
          <button aria-label="Mover arriba" onClick={() => move(0, -1)}>↑</button>
          <button aria-label="Mover a la izquierda" onClick={() => move(-1, 0)}>←</button>
          <button aria-label="Mover abajo" onClick={() => move(0, 1)}>↓</button>
          <button aria-label="Mover a la derecha" onClick={() => move(1, 0)}>→</button>
        </div>
      </div>
      <ul className="sr-only" aria-label="Quién está en cada sala">
        {state.players.map((p) => <li key={p.id}>{p.name}: {roomAt(p.x, p.y)}. {statusText(p)}</li>)}
      </ul>
    </>
  );
}
