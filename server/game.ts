import type { GameState, Mission, Player, Scenario, Task, TaskDef } from '../shared/types.ts';
import { CAFETERIA, ESTADOS, HELP, MEETING_ROOM, PAUSA_SEG, blockedByFurniture, roomAt, stepTo } from '../shared/types.ts';
import { buildReport } from './report.ts';
import { cleanLook } from '../shared/avatar.ts';

export const MAX_PLAYERS = 15;

// Cada persona recibe 3 al azar al empezar; el juego las marca solo. skill = índice en SKILLS.
export const MISSIONS: Omit<Mission, 'done'>[] = [
  { id: 'sala', titulo: 'Escribe en el chat desde la Sala de reuniones', skill: 0 },
  { id: 'mensajes', titulo: 'Escribe 3 mensajes en el chat', skill: 0 },
  { id: 'aceptar', titulo: 'Acepta una tarea que te asignen', skill: 1 },
  { id: 'cafe', titulo: 'Comparte una pausa en la Cafetería con alguien del equipo', skill: 1 },
  { id: 'ayuda', titulo: 'Apoya a alguien que marcó "Necesito ayuda"', skill: 2 },
  { id: 'a-tiempo', titulo: 'Termina una tarea antes de su plazo', skill: 3 },
];
const MISSION_PTS = 3;
const HELP_DIST = 2; // casillas (en línea recta por filas y columnas) para poder apoyar a alguien

export class Game {
  s: GameState;
  private startedAt = 0;
  private voteSec = 0;
  private firedEvents = 0;
  private nextId = 1;
  private scenario: Scenario;
  private scenarios: Scenario[];

  constructor(scenarios: Scenario[], initialId?: string) {
    this.scenarios = scenarios;
    this.scenario = scenarios.find((x) => x.id === initialId) ?? scenarios[0];
    this.s = this.fresh([]);
  }

  private fresh(players: Player[]): GameState {
    const { id, titulo, intro, votacion } = this.scenario;
    const scenarios = this.scenarios.map((x) => ({ id: x.id, titulo: x.titulo }));
    return { phase: 'lobby', scenario: { id, titulo, intro, votacion }, scenarios, players, tasks: [], chat: [], events: [] };
  }

  choose(scenarioId: string) {
    const next = this.scenarios.find((x) => x.id === scenarioId);
    if (this.s.phase !== 'lobby' || !next || next === this.scenario) return;
    this.scenario = next;
    const { id, titulo, intro, votacion } = next;
    this.s.scenario = { id, titulo, intro, votacion };
    this.system(`Escenario elegido: ${titulo}.`);
  }

  join(id: string, rawName: string, look?: unknown): string | null {
    const back = this.player(id);
    if (back) {
      back.online = true;
      return null;
    }
    const name = rawName.trim().slice(0, 20);
    if (!name) return 'Escribe tu nombre.';
    if (this.s.players.length >= MAX_PLAYERS) return `La oficina está llena (máximo ${MAX_PLAYERS}).`;
    if (this.s.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) return 'Ese nombre ya está en uso.';
    // Aparece en la primera casilla libre de la Recepción (6 x 4 = 24 lugares, más que el máximo de jugadores).
    const spots = Array.from({ length: 24 }, (_, i) => [1 + (i % 6), 1 + Math.floor(i / 6)]);
    const [x, y] = spots.find(([sx, sy]) => !this.occupied(sx, sy)) ?? spots[0];
    this.s.players.push({ id, name, look: cleanLook(look), dir: 1, x, y, stress: 2, stressLog: [], estado: 0, messages: 0, online: true, skills: [0, 0, 0, 0], missions: [] });
    this.system(`${name} entró a la oficina.`);
    return null;
  }

  leave(id: string) {
    const p = this.player(id);
    if (!p) return;
    // En plena partida se conserva al jugador (con sus tareas y votos) por si vuelve a conectarse.
    if (this.s.phase === 'lobby') this.s.players = this.s.players.filter((x) => x.id !== id);
    else p.online = false;
    p.mic = undefined;
    this.system(`${p.name} salió de la oficina.`);
  }

  player(id: string) {
    return this.s.players.find((p) => p.id === id);
  }

  move(id: string, dx: number, dy: number, seq?: number) {
    const p = this.player(id);
    if (!p) return;
    if (Number.isFinite(seq)) p.seq = seq; // el navegador descarta su predicción hasta aquí, se haya movido o no
    if (Math.abs(dx) + Math.abs(dy) !== 1) return;
    if (dx) p.dir = dx;
    [p.x, p.y] = stepTo(p, dx, dy, this.s.players);
  }

  setLook(id: string, look: unknown) {
    const p = this.player(id);
    if (p) p.look = cleanLook(look);
  }

  // Los muebles y las personas conectadas bloquean el paso; los desconectados no.
  private occupied(x: number, y: number) {
    return blockedByFurniture(x, y) || this.s.players.some((p) => p.online && p.x === x && p.y === y);
  }

  chat(id: string, raw: string) {
    const p = this.player(id);
    const text = raw.trim().slice(0, 300);
    if (!p || !text) return;
    p.messages++;
    const room = roomAt(p.x, p.y);
    this.push({ from: p.id, name: p.name, room, text });
    if (p.messages <= 10) this.gain(p, 0, 1); // tope para que no se sumen puntos repitiendo mensajes
    if (p.messages >= 3) this.mission(p, 'mensajes');
    if (room === MEETING_ROOM) this.mission(p, 'sala');
  }

  setMic(id: string, on: boolean) {
    const p = this.player(id);
    if (p) p.mic = on;
  }

  /** Apoyar a quien pidió ayuda: le baja un nivel de estrés y suma Empatía a quien ayuda. */
  help(id: string, targetId: string): string | null {
    const p = this.player(id);
    const t = this.player(targetId);
    if (!p || !t || p === t || !this.playing()) return null;
    if (t.estado !== HELP) return `${t.name} ya no está pidiendo ayuda.`;
    if (Math.abs(p.x - t.x) + Math.abs(p.y - t.y) > HELP_DIST) return `Acércate a ${t.name} para apoyarle.`;
    t.estado = 0;
    this.lowerStress(t);
    this.gain(p, 2, 3);
    this.mission(p, 'ayuda');
    this.system(`${p.name} apoyó a ${t.name}.`);
    return null;
  }

  private playing() {
    return this.s.phase === 'votacion' || this.s.phase === 'trabajo';
  }

  private gain(p: Player, skill: number, pts: number) {
    if (this.playing()) p.skills[skill] += pts;
  }

  private mission(p: Player, missionId: string) {
    const m = p.missions.find((x) => x.id === missionId && !x.done);
    if (!m || !this.playing()) return;
    m.done = true;
    this.gain(p, m.skill, MISSION_PTS);
    this.system(`${p.name} cumplió una misión: ${m.titulo}.`);
  }

  private lowerStress(p: Player) {
    p.stress = Math.max(1, p.stress - 1);
    p.stressLog.push(p.stress);
  }

  /** Pausas en la Cafetería. Devuelve true si algo cambió. */
  private rest(now: number): boolean {
    let changed = false;
    const inCafe = this.s.players.filter((p) => p.online && roomAt(p.x, p.y) === CAFETERIA);
    for (const p of this.s.players) {
      if (!this.playing() || !inCafe.includes(p)) {
        if (p.cafeSince !== undefined) { p.cafeSince = undefined; changed = true; }
        continue;
      }
      if (p.cafeSince === undefined) { p.cafeSince = now; changed = true; continue; }
      if (now - p.cafeSince < PAUSA_SEG * 1000) continue;
      p.cafeSince = now;
      changed = true;
      if (inCafe.length > 1) this.mission(p, 'cafe');
      if (p.stress > 1) {
        this.lowerStress(p);
        this.system(`${p.name} tomó una pausa en la ${CAFETERIA} y bajó su estrés.`);
      }
    }
    return changed;
  }

  setStress(id: string, level: number) {
    const p = this.player(id);
    if (!p || !Number.isInteger(level) || level < 1 || level > 5) return;
    p.stress = level;
    if (this.s.phase === 'votacion' || this.s.phase === 'trabajo') p.stressLog.push(level);
  }

  setEstado(id: string, estado: number) {
    const p = this.player(id);
    if (p && Number.isInteger(estado) && estado >= 0 && estado < ESTADOS.length) p.estado = estado;
  }

  start(now: number) {
    if (this.s.phase !== 'lobby' || this.s.players.length < 2) return;
    this.startedAt = now;
    this.firedEvents = 0;
    this.setPhase('votacion', now, this.scenario.votacion.segundos);
    for (const p of this.s.players) {
      const pool = [...MISSIONS].sort(() => Math.random() - 0.5);
      Object.assign(p, { stressLog: [p.stress], messages: 0, skills: [0, 0, 0, 0], missions: pool.slice(0, 3).map((m) => ({ ...m, done: false })) });
    }
    const perfiles = this.scenario.perfiles ?? [];
    const shuffled = [...this.s.players].sort(() => Math.random() - 0.5);
    shuffled.forEach((p, i) => { p.perfil = perfiles.length ? perfiles[i % perfiles.length] : undefined; });
    this.system(`Comienza el escenario "${this.scenario.titulo}". ${this.scenario.votacion.pregunta} Vayan a la ${MEETING_ROOM} para votar.`);
  }

  vote(id: string, candidate: string): string | null {
    const p = this.player(id);
    if (!p || this.s.phase !== 'votacion' || !this.player(candidate)) return null;
    if (roomAt(p.x, p.y) !== MEETING_ROOM) return `Para votar tienes que estar en la ${MEETING_ROOM}.`;
    p.vote = candidate;
    return null;
  }

  assign(id: string, taskId: string, assignee: string, now: number) {
    const t = this.task(taskId);
    if (id !== this.s.leaderId || this.s.phase !== 'trabajo' || !t || t.status === 'hecha' || !this.player(assignee)) return;
    t.assignee = assignee;
    t.status = 'asignada';
    if (!t.firstAssignedAt) this.gain(this.player(id)!, 3, 1);
    t.firstAssignedAt ??= now;
  }

  accept(id: string, taskId: string) {
    const t = this.task(taskId);
    if (!t || t.assignee !== id || t.status !== 'asignada') return;
    t.status = 'aceptada';
    const p = this.player(id)!;
    this.gain(p, 1, 1);
    this.mission(p, 'aceptar');
  }

  complete(id: string, taskId: string, now: number) {
    const t = this.task(taskId);
    if (!t || t.assignee !== id || t.status !== 'aceptada') return;
    t.status = 'hecha';
    t.doneAt = now;
    if (now <= t.deadline) {
      const p = this.player(id)!;
      this.gain(p, 3, 2);
      this.mission(p, 'a-tiempo');
    }
    if (this.s.tasks.every((x) => x.status === 'hecha')) this.finish(now);
  }

  finish(now: number) {
    if (this.s.phase !== 'trabajo' && this.s.phase !== 'votacion') return;
    this.s.phase = 'reporte';
    this.s.phaseEndsAt = undefined;
    this.s.report = buildReport(this.s, this.startedAt, this.voteSec, now);
    this.system('La partida terminó. Revisen el reporte de coaching.');
  }

  reset() {
    this.s.players = this.s.players.filter((p) => p.online);
    for (const p of this.s.players) Object.assign(p, { vote: undefined, perfil: undefined, stressLog: [], messages: 0, stress: 2, estado: 0, skills: [0, 0, 0, 0], missions: [], cafeSince: undefined });
    this.s = this.fresh(this.s.players);
    this.system('Nueva partida: esperando para empezar.');
  }

  /** Se llama cada segundo. Devuelve true si el estado cambió. */
  tick(now: number): boolean {
    const s = this.s;
    const rested = this.rest(now);
    if (s.phase === 'votacion') {
      const allVoted = s.players.some((p) => p.online) && s.players.every((p) => p.vote || !p.online);
      if (allVoted || now >= s.phaseEndsAt!) {
        this.resolveVote(now);
        return true;
      }
    }
    if (s.phase === 'trabajo') {
      const elapsed = (now - s.phaseStartedAt!) / 1000;
      const ev = this.scenario.eventos[this.firedEvents];
      if (ev && elapsed >= ev.segundo) {
        this.firedEvents++;
        for (const t of s.tasks) if (t.status !== 'hecha') t.deadline -= ev.recortePlazo * 1000;
        this.addTasks(ev.tareasNuevas, now, true);
        s.events.push({ titulo: ev.titulo, texto: ev.texto, firedAt: now });
        this.system(`Imprevisto: ${ev.titulo}. ${ev.texto}`);
        return true;
      }
      if (now >= s.phaseEndsAt!) {
        this.finish(now);
        return true;
      }
    }
    return rested;
  }

  private resolveVote(now: number) {
    const counts = new Map<string, number>();
    for (const p of this.s.players) if (p.vote) counts.set(p.vote, (counts.get(p.vote) ?? 0) + 1);
    // Empate: gana quien entró primero a la oficina.
    let best: string | undefined;
    for (const p of this.s.players) if ((counts.get(p.id) ?? 0) > (counts.get(best ?? '') ?? 0)) best = p.id;
    this.voteSec = Math.round((now - this.s.phaseStartedAt!) / 1000);
    this.s.leaderId = best;
    const leader = best ? this.player(best)!.name : null;
    this.system(leader ? `${leader} coordinará al equipo (${counts.get(best!)} votos).` : 'Nadie votó: el equipo trabajará sin líder.');
    this.setPhase('trabajo', now, this.scenario.trabajo.segundos);
    this.addTasks(this.scenario.tareas, now, false);
  }

  private addTasks(defs: TaskDef[], now: number, fromEvent: boolean) {
    for (const d of defs) {
      this.s.tasks.push({ id: `t${this.nextId++}`, titulo: d.titulo, deadline: now + d.plazo * 1000, status: 'libre', fromEvent });
    }
  }

  private setPhase(phase: GameState['phase'], now: number, seconds: number) {
    this.s.phase = phase;
    this.s.phaseStartedAt = now;
    this.s.phaseEndsAt = now + seconds * 1000;
  }

  private task(id: string): Task | undefined {
    return this.s.tasks.find((t) => t.id === id);
  }

  private system(text: string) {
    this.push({ from: '', name: 'Oficina', room: '', text, system: true });
  }

  private push(m: { from: string; name: string; room: string; text: string; system?: boolean }) {
    this.s.chat.push({ id: this.nextId++, at: Date.now(), ...m });
    if (this.s.chat.length > 200) this.s.chat.shift();
  }
}

export function validateScenario(x: any): Scenario {
  const ok =
    x && typeof x.id === 'string' && typeof x.titulo === 'string' && typeof x.intro === 'string' &&
    x.votacion?.segundos > 0 && typeof x.votacion?.pregunta === 'string' &&
    x.trabajo?.segundos > 0 && Array.isArray(x.tareas) && Array.isArray(x.eventos) &&
    x.tareas.every((t: any) => typeof t.titulo === 'string' && t.plazo > 0) &&
    x.eventos.every((e: any) => e.segundo >= 0 && typeof e.titulo === 'string' && Array.isArray(e.tareasNuevas)) &&
    (x.perfiles === undefined || (Array.isArray(x.perfiles) && x.perfiles.every((p: any) => typeof p.nombre === 'string' && typeof p.instrucciones === 'string')));
  if (!ok) throw new Error('El escenario no tiene el formato esperado (ver scenarios/sin-liderazgo.json).');
  return x;
}
