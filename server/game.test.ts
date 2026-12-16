import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, validateScenario } from './game.ts';

const scenario = validateScenario(JSON.parse(readFileSync(new URL('../scenarios/sin-liderazgo.json', import.meta.url), 'utf8')));

test('partida completa: votación, evento, tareas y reporte', () => {
  const g = new Game(scenario);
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
  const g = new Game(scenario);
  g.join('a', 'Ana');
  g.join('b', 'Beto');
  g.start(0);
  g.leave('b');
  assert.equal(g.player('b')!.online, false);
  assert.equal(g.join('b', 'cualquiera'), null);
  assert.equal(g.player('b')!.online, true);
});
