import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../shared/types.ts';
import { socket } from './socket.ts';

export function Chat({ state }: { state: GameState }) {
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const lastId = state.chat.at(-1)?.id;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [lastId, state.phase]); // al cambiar de fase el panel cambia de alto y el chat se achica

  return (
    <section className="card chat" aria-labelledby="chat-title">
      <h2 id="chat-title">Chat del equipo</h2>
      {state.chat.length === 0 ? (
        <p className="hint">Todavía no hay mensajes.</p>
      ) : (
        <ol className="messages" ref={list} aria-live="polite">
          {state.chat.map((m) => (
            <li key={m.id} className={m.system ? 'system' : ''}>
              {!m.system && <><strong>{m.name}</strong> <span className="hint">({m.room})</span>: </>}
              {m.text}
            </li>
          ))}
        </ol>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          socket.emit('chat', text);
          setText('');
        }}
      >
        <label htmlFor="msg">Mensaje</label>
        <div className="row">
          <input id="msg" value={text} maxLength={300} autoComplete="off" onChange={(e) => setText(e.target.value)} />
          <button disabled={!text.trim()}>Enviar</button>
        </div>
      </form>
    </section>
  );
}
