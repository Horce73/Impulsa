import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { Game, validateScenario } from './game.ts';

const PORT = Number(process.env.PORT ?? 3100);
const root = fileURLToPath(new URL('..', import.meta.url));
const scenarioFile = join(root, 'scenarios', `${process.env.ESCENARIO ?? 'sin-liderazgo'}.json`);
const game = new Game(validateScenario(JSON.parse(readFileSync(scenarioFile, 'utf8'))));

// Sirve el cliente ya compilado (dist/) para que todos entren por un solo puerto.
const dist = join(root, 'dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const http = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = join(dist, path === '/' ? 'index.html' : path);
  try {
    if (!file.startsWith(dist)) throw new Error();
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('No encontrado. Si estás en desarrollo, abre el puerto de Vite (5173).');
  }
});

const io = new Server(http);
const broadcast = () => io.emit('state', game.s);

io.on('connection', (socket) => {
  // id = token que el navegador guarda, para recuperar al jugador si se corta la conexión.
  // shortcut: el token también es el id público del jugador, así que alguien podría suplantarlo; separar id y token antes de usarlo fuera del aula.
  let id = '';
  const str = (v: unknown) => (typeof v === 'string' ? v : '');

  socket.on('join', (token, name, ack) => {
    if (id || typeof ack !== 'function') return;
    const t = str(token).slice(0, 64);
    const error = t ? game.join(t, str(name)) : 'Falta el identificador.';
    if (!error) id = t;
    ack({ error });
    if (!error) broadcast();
  });
  socket.on('move', (dx, dy) => { game.move(id, Number(dx), Number(dy)); broadcast(); });
  socket.on('chat', (text) => { game.chat(id, str(text)); broadcast(); });
  socket.on('stress', (level) => { game.setStress(id, Number(level)); broadcast(); });
  socket.on('start', () => { if (!id) return; game.start(Date.now()); broadcast(); });
  socket.on('vote', (candidate, ack) => {
    const error = game.vote(id, str(candidate));
    if (typeof ack === 'function') ack({ error });
    broadcast();
  });
  socket.on('assign', (taskId, assignee) => { game.assign(id, str(taskId), str(assignee), Date.now()); broadcast(); });
  socket.on('accept', (taskId) => { game.accept(id, str(taskId)); broadcast(); });
  socket.on('complete', (taskId) => { game.complete(id, str(taskId), Date.now()); broadcast(); });
  socket.on('finish', () => { if (!id) return; game.finish(Date.now()); broadcast(); });
  socket.on('reset', () => { if (id && game.s.phase === 'reporte') { game.reset(); broadcast(); } });
  socket.on('disconnect', () => { if (id) { game.leave(id); broadcast(); } });
  socket.emit('state', game.s);
});

setInterval(() => { if (game.tick(Date.now())) broadcast(); }, 1000);

http.listen(PORT, '0.0.0.0', () => console.log(`Impulsa en http://localhost:${PORT} (escenario: ${scenarioFile})`));
