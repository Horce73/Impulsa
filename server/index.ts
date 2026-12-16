import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { AccessToken } from 'livekit-server-sdk';
import { Game, validateScenario } from './game.ts';

// Voz: las claves van en .env (ver .env.example). Sin ellas, la oficina funciona sin voz.
const { LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } = process.env;
const voice = Boolean(LIVEKIT_URL && LIVEKIT_API_KEY && LIVEKIT_API_SECRET);

const PORT = Number(process.env.PORT ?? 3100);
const root = fileURLToPath(new URL('..', import.meta.url));
// Carga todos los escenarios de scenarios/. Uno con errores se avisa y se salta, sin tumbar el servidor.
const scenarioDir = join(root, 'scenarios');
const scenarios = readdirSync(scenarioDir).filter((f) => f.endsWith('.json')).sort().flatMap((f) => {
  try {
    return [validateScenario(JSON.parse(readFileSync(join(scenarioDir, f), 'utf8')))];
  } catch (e) {
    console.error(`Escenario ${f} ignorado: ${(e as Error).message}`);
    return [];
  }
});
if (!scenarios.length) throw new Error('No hay escenarios válidos en scenarios/.');
const game = new Game(scenarios, process.env.ESCENARIO ?? 'sin-liderazgo');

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
// Cada quien recibe solo su propio perfil secreto; en el reporte se revelan todos.
const view = (viewer: string) =>
  game.s.phase === 'reporte' ? game.s : { ...game.s, players: game.s.players.map((p) => (p.id === viewer ? p : { ...p, perfil: undefined })) };
const broadcast = () => { for (const s of io.sockets.sockets.values()) s.emit('state', view(s.data.id ?? '')); };

io.on('connection', (socket) => {
  // id = token que el navegador guarda, para recuperar al jugador si se corta la conexión.
  // shortcut: el token también es el id público del jugador, así que alguien podría suplantarlo; separar id y token antes de usarlo fuera del aula.
  let id = '';
  const str = (v: unknown) => (typeof v === 'string' ? v : '');

  socket.on('join', (token, name, look, ack) => {
    if (id || typeof ack !== 'function') return;
    const t = str(token).slice(0, 64);
    const error = t ? game.join(t, str(name), look) : 'Falta el identificador.';
    if (!error) id = socket.data.id = t;
    ack({ error });
    if (!error) broadcast();
  });
  socket.on('move', (dx, dy, seq) => { game.move(id, Number(dx), Number(dy), Number(seq)); broadcast(); });
  socket.on('look', (look) => { game.setLook(id, look); broadcast(); });
  socket.on('chat', (text) => { game.chat(id, str(text)); broadcast(); });
  socket.on('stress', (level) => { game.setStress(id, Number(level)); broadcast(); });
  socket.on('estado', (estado) => { game.setEstado(id, Number(estado)); broadcast(); });
  socket.on('mic', (on) => { game.setMic(id, on === true); broadcast(); });
  socket.on('help', (target, ack) => {
    const error = game.help(id, str(target));
    if (typeof ack === 'function') ack({ error });
    broadcast();
  });
  // Una sola sala de LiveKit para toda la oficina; cada navegador escucha solo a quienes están en su misma sala del mapa.
  socket.on('voz', async (ack) => {
    if (typeof ack !== 'function') return;
    const p = game.player(id);
    if (!p) return ack({ error: 'Primero entra a la oficina.' });
    if (!voice) return ack({ error: 'La voz no está configurada en el servidor.' });
    const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, { identity: id, name: p.name, ttl: '6h' });
    at.addGrant({ roomJoin: true, room: 'impulsa', canPublish: true, canSubscribe: true });
    ack({ url: LIVEKIT_URL, token: await at.toJwt() });
  });
  socket.on('scenario', (sid) => { if (!id) return; game.choose(str(sid)); broadcast(); });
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
  socket.emit('state', view(''));
});

setInterval(() => { if (game.tick(Date.now())) broadcast(); }, 1000);

http.listen(PORT, '0.0.0.0', () => console.log(`Impulsa en http://localhost:${PORT} (escenarios: ${scenarios.map((x) => x.id).join(', ')}; activo: ${game.s.scenario.id}; voz: ${voice ? 'LiveKit' : 'sin configurar'})`));
