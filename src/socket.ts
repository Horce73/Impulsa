import { io } from 'socket.io-client';
import { DEFAULT_LOOK, cleanLook, type Look } from '../shared/avatar.ts';

// Conecta App.tsx cuando ya escucha 'state'; si no, el primer estado se pierde.
export const socket = io({ autoConnect: false });

// Token por navegador: si se corta la conexión, el servidor devuelve al mismo jugador.
// No uso crypto.randomUUID: no existe en http:// por IP de la red local (no es contexto seguro).
export const token = localStorage.getItem('impulsa-token') ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
localStorage.setItem('impulsa-token', token);

export const savedLook = (): Look => {
  try {
    return cleanLook(JSON.parse(localStorage.getItem('impulsa-look') ?? 'null'));
  } catch {
    return DEFAULT_LOOK;
  }
};

export function join(name: string, look: Look = savedLook()): Promise<string | null> {
  return new Promise((resolve) =>
    socket.emit('join', token, name, look, (r: { error: string | null }) => {
      if (!r.error) {
        localStorage.setItem('impulsa-name', name);
        localStorage.setItem('impulsa-look', JSON.stringify(look));
      }
      resolve(r.error);
    }),
  );
}

// Al reconectar, vuelve a entrar con el nombre guardado.
socket.on('connect', () => {
  const name = localStorage.getItem('impulsa-name');
  if (name) join(name);
});
