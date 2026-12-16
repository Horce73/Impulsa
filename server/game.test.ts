import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, validateScenario } from './game.ts';

const load = (f: string) => validateScenario(JSON.parse(readFileSync(new URL(`../scenarios/${f}.json`, import.meta.url), 'utf8')));
const scenario = load('sin-liderazgo');

test('partida completa: votación, evento, tareas y reporte', () => {
  const g = new Game([scenario]);
  let now = 1_000_000;
  assert.equal(g.join('a', 'Ana'), null);
  assert.equal(g.join('b', 'Beto'), null);
  assert.equal(g.join('c', 'ana'), 'Ese nombre ya está en uso.');

  g.start(now);
  assert.equal(g.s.phase, 'votacion');

  // Fuera de la sala de reuniones no se vota.
  assert.match(g.vote('a', 'a')!, /Sala de reuniones/);
  for (const id of ['a', 'b']) Object.assign(g.player(id)!, { x: 10, y: 2 });
  g.vote('a', 'a');
  g.vote('b', 'a');
  now += 20_000;
  g.tick(now);
  assert.equal(g.s.phase, 'trabajo');
  assert.equal(g.s.leaderId, 'a');

  // Solo el líder asigna.
  const [t1] = g.s.tasks;
  g.assign('b', t1.id, 'b', now);
  assert.equal(t1.status, 'libre');
  g.assign('a', t1.id, 'b', now);
  g.accept('b', t1.id);
  g.complete('b', t1.id, now + 1000);
  assert.equal(t1.status, 'hecha');

  // Evento a los 120 s: recorta plazos y agrega tareas.
  const before = g.s.tasks[1].deadline;
  now += 120_000;
  g.tick(now);
  assert.equal(g.s.events.length, 1);
  assert.equal(g.s.tasks[1].deadline, before - 30_000);
  const evTask = g.s.tasks.find((t) => t.fromEvent)!;
  g.assign('a', evTask.id, 'a', now + 15_000);

  g.chat('a', 'Yo me encargo del cliente');
  g.finish(now + 20_000);
  const r = g.s.report!;
  assert.equal(r.leaderName, 'Ana');
  assert.equal(r.leaderVotes, 2);
  assert.equal(r.voteSec, 20);
  assert.equal(r.tasksOnTime, 1);
  assert.equal(r.tasksOpen, scenario.tareas.length + 2 - 1);
  assert.equal(r.eventReactionSec, 15);
  assert.ok(r.notes.some((n) => n.includes('Beto no escribió')));
});

test('el jugador que se desconecta en plena partida vuelve con su token', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  g.join('b', 'Beto');
  g.start(0);
  g.leave('b');
  assert.equal(g.player('b')!.online, false);
  assert.equal(g.join('b', 'cualquiera'), null);
  assert.equal(g.player('b')!.online, true);
});

test('elegir escenario en la sala y repartir perfiles distintos', () => {
  const g = new Game([scenario, load('caracteres-distintos')]);
  for (const [id, n] of [['a', 'Ana'], ['b', 'Beto'], ['c', 'Caro']]) g.join(id, n);
  g.choose('caracteres-distintos');
  assert.equal(g.s.scenario.id, 'caracteres-distintos');
  g.start(0);
  g.choose('sin-liderazgo'); // ya empezó: no cambia
  assert.equal(g.s.scenario.id, 'caracteres-distintos');
  const perfiles = new Set(g.s.players.map((p) => p.perfil?.nombre));
  assert.equal(perfiles.size, 3);
  g.finish(1000);
  assert.ok(g.s.report!.players.every((p) => p.perfil));
});

test('dos personas no pueden ocupar la misma casilla', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana', { skin: 99, hair: 1 });
  g.join('b', 'Beto');
  const [a, b] = g.s.players;
  assert.notDeepEqual([a.x, a.y], [b.x, b.y]);
  assert.deepEqual(a.look, { skin: 1, hair: 1, hairColor: 1, outfit: 2 }); // fuera de rango vuelve al valor por defecto
  g.move('b', -1, 0); // Beto está a la derecha de Ana: no puede pisarla
  assert.deepEqual([b.x, b.y], [2, 1]);
  assert.equal(b.dir, -1);
});

test('los muebles bloquean el paso y las sillas no', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  const a = g.player('a')!;
  Object.assign(a, { x: 6, y: 2 });
  g.move('a', 1, 0); // mostrador de la recepción en x=7
  assert.deepEqual([a.x, a.y], [6, 2]);
  Object.assign(a, { x: 2, y: 10 });
  g.move('a', 0, -1); // silla del escritorio en (2, 9): se puede pisar
  assert.deepEqual([a.x, a.y], [2, 9]);
  g.move('a', 0, -1); // escritorio en y=8
  assert.deepEqual([a.x, a.y], [2, 9]);
});

test('el estado elegido solo acepta valores de la lista', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  const a = g.player('a')!;
  assert.equal(a.estado, 0);
  g.setEstado('a', 2);
  assert.equal(a.estado, 2);
  g.setEstado('a', 7);
  g.setEstado('a', NaN);
  assert.equal(a.estado, 2);
});

test('las paredes solo se cruzan por las puertas', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  const a = g.player('a')!;
  Object.assign(a, { x: 1, y: 5 });
  g.move('a', 0, 1); // pared entre Recepción y Área de trabajo
  assert.deepEqual([a.x, a.y], [1, 5]);
  Object.assign(a, { x: 3, y: 5 });
  g.move('a', 0, 1); // puerta en x 3-4
  assert.deepEqual([a.x, a.y], [3, 6]);
  Object.assign(a, { x: 7, y: 5 });
  g.move('a', 1, 0); // puerta hacia la Sala de reuniones
  assert.deepEqual([a.x, a.y], [8, 5]);
});

test('el paso guarda el seq aunque choque, para que el navegador descarte su predicción', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  const a = g.player('a')!;
  Object.assign(a, { x: 6, y: 2 });
  g.move('a', 1, 0, 41); // mostrador
  assert.deepEqual([a.x, a.y, a.seq], [6, 2, 41]);
  g.move('a', -1, 0, 42);
  assert.deepEqual([a.x, a.y, a.seq], [5, 2, 42]);
});

test('misiones y habilidades: se cumplen con acciones y suman puntos', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  g.join('b', 'Beto');
  g.chat('a', 'en la sala de espera no cuenta');
  g.start(1_000_000);
  const ana = g.player('a')!;
  assert.equal(ana.missions.length, 3);
  assert.equal(new Set(ana.missions.map((m) => m.id)).size, 3);
  assert.deepEqual(ana.skills, [0, 0, 0, 0]);
  // Se fuerzan misiones conocidas para probar.
  ana.missions = [{ id: 'sala', titulo: 'x', skill: 0, done: false }];
  Object.assign(ana, { x: 10, y: 2 });
  g.chat('a', 'Propongo que coordine Beto');
  assert.equal(ana.missions[0].done, true);
  assert.equal(ana.skills[0], 1 + 3);
  assert.ok(g.s.chat.some((m) => m.system && m.text.includes('Ana cumplió una misión')));
});

test('una pausa en la Cafetería baja el estrés y suma la misión compartida', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  g.join('b', 'Beto');
  let now = 1_000_000;
  g.start(now);
  const ana = g.player('a')!;
  ana.missions = [{ id: 'cafe', titulo: 'x', skill: 1, done: false }];
  Object.assign(ana, { x: 18, y: 9, stress: 4 });
  Object.assign(g.player('b')!, { x: 19, y: 9 });
  assert.equal(g.tick(now), true);
  now += 9_000;
  g.tick(now);
  assert.equal(ana.stress, 4);
  now += 1_000;
  g.tick(now);
  assert.equal(ana.stress, 3);
  assert.equal(ana.missions[0].done, true);
  // Al salir se corta la pausa.
  Object.assign(ana, { x: 2, y: 2 });
  g.tick(now + 1000);
  assert.equal(ana.cafeSince, undefined);
});

test('apoyar a quien pidió ayuda: hay que estar cerca y suma Empatía', () => {
  const g = new Game([scenario]);
  g.join('a', 'Ana');
  g.join('b', 'Beto');
  g.start(1_000_000);
  const [ana, beto] = [g.player('a')!, g.player('b')!];
  Object.assign(ana, { x: 2, y: 9, stress: 5, estado: 2 });
  Object.assign(beto, { x: 12, y: 9, missions: [] }); // sin misiones al azar que sumen puntos extra
  assert.match(g.help('b', 'a')!, /Acércate/);
  Object.assign(beto, { x: 3, y: 10 });
  assert.equal(g.help('b', 'a'), null);
  assert.equal(ana.stress, 4);
  assert.equal(ana.estado, 0);
  assert.equal(beto.skills[2], 3);
  assert.match(g.help('b', 'a')!, /ya no está pidiendo ayuda/);
});
