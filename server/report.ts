import type { GameState, Report } from '../shared/types.ts';
import { SKILLS } from '../shared/types.ts';

// Una sugerencia por habilidad blanda, en el orden de SKILLS.
const SKILL_TIPS = [
  'Acuerden avisar en el chat cada vez que alguien toma o termina algo.',
  'Ofrézcanse a tomar tareas sin esperar a que el líder las reparta.',
  'Cuando alguien marque "Necesito ayuda", acérquense a apoyarle.',
  'Terminen primero las tareas con el plazo más cercano.',
];

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function buildReport(s: GameState, startedAt: number, voteSec: number, now: number): Report {
  const leader = s.players.find((p) => p.id === s.leaderId);
  const leaderVotes = s.players.filter((p) => p.vote && p.vote === s.leaderId).length;
  const voters = s.players.filter((p) => p.vote).length;

  const done = s.tasks.filter((t) => t.status === 'hecha');
  const onTime = done.filter((t) => t.doneAt! <= t.deadline).length;

  const event = s.events[0];
  const eventTasks = s.tasks.filter((t) => t.fromEvent && t.firstAssignedAt);
  const firstReaction = eventTasks.length ? Math.min(...eventTasks.map((t) => t.firstAssignedAt!)) : null;
  const eventReactionSec = event && firstReaction ? Math.round((firstReaction - event.firedAt) / 1000) : null;

  const players = s.players.map((p) => ({
    name: p.name,
    leader: p.id === s.leaderId,
    perfil: p.perfil?.nombre,
    messages: p.messages,
    tasksDone: done.filter((t) => t.assignee === p.id).length,
    stressAvg: avg(p.stressLog),
    skills: p.skills,
    missionsDone: p.missions.filter((m) => m.done).length,
    missionsTotal: p.missions.length,
  }));

  const r: Report = {
    durationSec: Math.round((now - startedAt) / 1000),
    leaderName: leader?.name ?? null,
    leaderVotes,
    voters,
    voteSec,
    tasksTotal: s.tasks.length,
    tasksOnTime: onTime,
    tasksLate: done.length - onTime,
    tasksOpen: s.tasks.length - done.length,
    eventReactionSec,
    players,
    notes: [],
  };
  r.notes = coachingNotes(r, s.events.length > 0);
  return r;
}

function coachingNotes(r: Report, eventFired: boolean): string[] {
  const notes: string[] = [];

  if (!r.leaderName) {
    notes.push('El equipo no eligió líder. Antes de votar conviene acordar qué se espera de quien coordine.');
  } else if (r.voters > 0 && r.leaderVotes / r.voters < 0.5) {
    notes.push(`${r.leaderName} quedó como líder con ${r.leaderVotes} de ${r.voters} votos: el liderazgo no tiene un respaldo claro. Vale la pena que explique cómo va a coordinar.`);
  } else if (r.voters > 0 && r.leaderVotes === r.voters) {
    notes.push(`${r.leaderName} fue elegido por unanimidad: el equipo tiene un punto de partida sólido.`);
  }

  if (r.tasksOpen + r.tasksLate === 0 && r.tasksTotal > 0) {
    notes.push('Todas las tareas se completaron a tiempo.');
  } else if (r.tasksTotal > 0) {
    const parts = [r.tasksLate && `${r.tasksLate} se entregaron tarde`, r.tasksOpen && `${r.tasksOpen} quedaron sin terminar`].filter(Boolean);
    notes.push(`De ${r.tasksTotal} tareas, ${parts.join(' y ')}. Practiquen priorizar: qué se entrega primero y qué se puede soltar.`);
  }

  if (eventFired) {
    if (r.eventReactionSec === null) {
      notes.push('Nadie tomó las tareas nuevas después del cambio del cliente. Ante un imprevisto, el primer paso es repartir lo nuevo.');
    } else if (r.eventReactionSec > 60) {
      notes.push(`El equipo tardó ${r.eventReactionSec} s en reaccionar al cambio del cliente. Un acuerdo previo sobre quién decide ante imprevistos acorta ese tiempo.`);
    } else {
      notes.push(`El equipo reaccionó al cambio del cliente en ${r.eventReactionSec} s.`);
    }
  }

  const silent = r.players.filter((p) => p.messages === 0).map((p) => p.name);
  if (silent.length) {
    notes.push(silent.length === 1
      ? `${silent[0]} no escribió en el chat. Quien coordina puede preguntarle directamente su opinión.`
      : `${silent.join(', ')} no escribieron en el chat. Quien coordina puede preguntarles directamente su opinión.`);
  }

  const stressed = r.players.filter((p) => p.stressAvg !== null && p.stressAvg >= 4).map((p) => p.name);
  if (stressed.length) {
    notes.push(`${stressed.join(', ')} ${stressed.length === 1 ? 'reportó' : 'reportaron'} estrés alto. Conviene revisar si la carga de tareas era equilibrada.`);
  }

  const totals = SKILLS.map((_, i) => r.players.reduce((sum, p) => sum + (p.skills[i] ?? 0), 0));
  if (totals.some((t) => t > 0)) {
    const low = totals.indexOf(Math.min(...totals));
    notes.push(`La habilidad que menos practicó el equipo fue ${SKILLS[low]}. ${SKILL_TIPS[low]}`);
  }
  return notes;
}
