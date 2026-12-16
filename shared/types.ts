import type { Look } from './avatar.ts';

export type Phase = 'lobby' | 'votacion' | 'trabajo' | 'reporte';

export interface Room {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Mapa en casillas. Las salas son zonas del piso, sin paredes que bloqueen.
export const MAP_W = 24;
export const MAP_H = 14;
export const ROOMS: Room[] = [
  { name: 'Recepción', x: 0, y: 0, w: 8, h: 6 },
  { name: 'Sala de reuniones', x: 8, y: 0, w: 16, h: 6 },
  { name: 'Área de trabajo', x: 0, y: 6, w: 16, h: 8 },
  { name: 'Cafetería', x: 16, y: 6, w: 8, h: 8 },
];
export const MEETING_ROOM = 'Sala de reuniones';

export function roomAt(x: number, y: number): string {
  return ROOMS.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.name ?? '';
}

export interface TaskDef {
  titulo: string;
  plazo: number; // segundos desde que empieza el trabajo, o desde el evento
}

export interface EventDef {
  segundo: number;
  titulo: string;
  texto: string;
  recortePlazo: number;
  tareasNuevas: TaskDef[];
}

export interface Profile {
  nombre: string;
  instrucciones: string;
}

export interface Scenario {
  id: string;
  titulo: string;
  intro: string;
  votacion: { segundos: number; pregunta: string };
  trabajo: { segundos: number };
  tareas: TaskDef[];
  eventos: EventDef[];
  perfiles?: Profile[]; // se reparten en secreto al empezar
}

export interface Player {
  id: string;
  name: string;
  look: Look;
  dir: number; // 1 mira a la derecha, -1 a la izquierda
  x: number;
  y: number;
  stress: number; // autoevaluación 1 a 5
  stressLog: number[];
  messages: number;
  online: boolean;
  vote?: string;
  perfil?: Profile; // el servidor solo se lo envía a su dueño hasta el reporte
}

export interface Task {
  id: string;
  titulo: string;
  deadline: number; // epoch ms
  status: 'libre' | 'asignada' | 'aceptada' | 'hecha';
  assignee?: string;
  doneAt?: number;
  fromEvent: boolean;
  firstAssignedAt?: number;
}

export interface ChatMsg {
  id: number;
  from: string;
  name: string;
  room: string;
  text: string;
  at: number;
  system?: boolean;
}

export interface FiredEvent {
  titulo: string;
  texto: string;
  firedAt: number;
}

export interface PlayerReport {
  name: string;
  leader: boolean;
  perfil?: string;
  messages: number;
  tasksDone: number;
  stressAvg: number | null;
}

export interface Report {
  durationSec: number;
  leaderName: string | null;
  leaderVotes: number;
  voters: number;
  voteSec: number;
  tasksTotal: number;
  tasksOnTime: number;
  tasksLate: number;
  tasksOpen: number;
  eventReactionSec: number | null;
  players: PlayerReport[];
  notes: string[];
}

export interface GameState {
  phase: Phase;
  scenario: Pick<Scenario, 'id' | 'titulo' | 'intro' | 'votacion'>;
  scenarios: { id: string; titulo: string }[];
  players: Player[];
  leaderId?: string;
  tasks: Task[];
  chat: ChatMsg[];
  phaseStartedAt?: number;
  phaseEndsAt?: number;
  events: FiredEvent[];
  report?: Report;
}
