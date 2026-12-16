import { useEffect, useReducer, useRef } from 'react';
import type { GameState, Player } from '../shared/types.ts';
import { ESTADOS, MAP_H, MAP_W, ROOMS, roomAt, stepTo } from '../shared/types.ts';
import { LEVELS } from './PhasePanel.tsx';
import { socket } from './socket.ts';
import { Character } from './Character.tsx';
import { FurnitureLayer } from './Furniture.tsx';

const KEYS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
};
const pct = (v: number, total: number) => `${(v / total) * 100}%`;
const STEP_MS = 120; // igual que la transición de .avatar en styles.css

export function Office({ state, me: server, now }: { state: GameState; me: Player; now: number }) {
  // Predicción: mi paso se dibuja al tiro y el servidor lo confirma después (seq cuenta desde la hora para no chocar tras recargar).
  const seq = useRef(Date.now());
  const pending = useRef<{ seq: number; dx: number; dy: number }[]>([]);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const move = (dx: number, dy: number) => {
    seq.current++;
    pending.current.push({ seq: seq.current, dx, dy });
    socket.emit('move', dx, dy, seq.current);
    redraw();
  };
  pending.current = pending.current.filter((m) => m.seq > (server.seq ?? 0));
  const me = { ...server };
  for (const m of pending.current) {
    if (m.dx) me.dir = m.dx;
    [me.x, me.y] = stepTo(me, m.dx, m.dy, state.players);
  }

  // Camina quien cambió de casilla hace menos de 1,5 pasos; al pasar ese tiempo se redibuja para que se detenga.
  const moved = useRef(new Map<string, { x: number; y: number; at: number }>());
  const t = Date.now();
  const walking = new Set<string>();
  for (const p of state.players.map((p) => (p.id === me.id ? me : p))) {
    const prev = moved.current.get(p.id);
    if (!prev || prev.x !== p.x || prev.y !== p.y) moved.current.set(p.id, { x: p.x, y: p.y, at: prev ? t : 0 });
    if (t - moved.current.get(p.id)!.at < STEP_MS * 1.5) walking.add(p.id);
  }
  useEffect(() => {
    if (!walking.size) return;
    const timer = setTimeout(redraw, STEP_MS * 1.5);
    return () => clearTimeout(timer);
  });

  // Con la tecla apretada camina a ritmo fijo, sin esperar la repetición del sistema operativo.
  useEffect(() => {
    const held: string[] = [];
    let timer: ReturnType<typeof setInterval> | undefined;
    const keyOf = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const stop = () => { held.length = 0; clearInterval(timer); timer = undefined; };
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      const k = keyOf(e);
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !KEYS[k]) return;
      e.preventDefault();
      if (held.includes(k)) return;
      held.push(k);
      move(...KEYS[k]);
      clearInterval(timer);
      timer = setInterval(() => held.length && move(...KEYS[held.at(-1)!]), STEP_MS);
    };
    const onUp = (e: KeyboardEvent) => {
      const i = held.indexOf(keyOf(e));
      if (i >= 0) held.splice(i, 1);
      if (!held.length) stop();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', stop);
    return () => { stop(); window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', stop); };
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
        {state.players.map((p) => (p.id === me.id ? me : p)).map((p) => (
          <div key={p.id} className={`avatar${p.id === me.id ? ' me' : ''}${p.online ? '' : ' offline'}${bubbles.has(p.id) ? ' talking' : ''}${walking.has(p.id) ? ' walking' : ''}`}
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
            {p.online && p.mic === false && (
              <svg className="mic-off" viewBox="0 0 16 16" aria-hidden>
                <title>Silenciado</title>
                <rect x="5.5" y="1.5" width="5" height="8" rx="2.5" />
                <path d="M3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.5M2 2l12 12" />
              </svg>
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
          Estás en: <strong>{roomAt(me.x, me.y)}</strong>. Muévete con las flechas, W A S D o estos botones. Se cambia de sala por las puertas; los muebles no se atraviesan, las sillas y alfombras sí. Con voz, oyes solo a quienes están en tu sala.
        </p>
        <div className="pad">
          <button aria-label="Mover arriba" onClick={() => move(0, -1)}>↑</button>
          <button aria-label="Mover a la izquierda" onClick={() => move(-1, 0)}>←</button>
          <button aria-label="Mover abajo" onClick={() => move(0, 1)}>↓</button>
          <button aria-label="Mover a la derecha" onClick={() => move(1, 0)}>→</button>
        </div>
      </div>
      <ul className="sr-only" aria-label="Quién está en cada sala">
        {state.players.map((p) => <li key={p.id}>{p.name}: {roomAt(p.x, p.y)}. {statusText(p)}{p.mic === false && '. Silenciado'}</li>)}
      </ul>
    </>
  );
}
