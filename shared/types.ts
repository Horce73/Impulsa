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
export const CAFETERIA = 'Cafetería';
export const PAUSA_SEG = 10; // segundos seguidos en la Cafetería para bajar un nivel de estrés

export type FurnitureKind = 'mesa' | 'escritorio' | 'silla' | 'planta' | 'mostrador' | 'cafetera' | 'pizarra' | 'mesita' | 'alfombra' | 'sofa' | 'estante' | 'impresora';

export interface Furniture {
  kind: FurnitureKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

// Todo bloquea el paso menos las sillas. La zona donde aparece la gente (x 1-6, y 1-4) queda libre.
const desks = [1, 6, 11].flatMap((x) => [8, 11].flatMap((y) => [
  { kind: 'escritorio' as const, x, y, w: 3, h: 1 },
  { kind: 'silla' as const, x: x + 1, y: y + 1, w: 1, h: 1 },
]));
export const FURNITURE: Furniture[] = [
  // Alfombras primero para que queden debajo; se pueden pisar.
  { kind: 'alfombra', x: 1, y: 1, w: 5, h: 4 },
  { kind: 'alfombra', x: 11, y: 1, w: 9, h: 4 },
  // Recepción
  { kind: 'sofa', x: 0, y: 2, w: 1, h: 3 },
  { kind: 'mostrador', x: 7, y: 1, w: 1, h: 3 },
  { kind: 'planta', x: 0, y: 0, w: 1, h: 1 },
  // Sala de reuniones
  // Sillas en casillas enteras para que quien se sienta quede justo encima.
  { kind: 'pizarra', x: 13, y: 0, w: 5, h: 1 },
  { kind: 'mesa', x: 12, y: 2, w: 7, h: 2 },
  ...[12, 14, 16, 18].flatMap((x) => [
    { kind: 'silla' as const, x, y: 1, w: 1, h: 1 },
    { kind: 'silla' as const, x, y: 4, w: 1, h: 1 },
  ]),
  { kind: 'planta', x: 23, y: 0, w: 1, h: 1 },
  // Área de trabajo
  ...desks,
  { kind: 'planta', x: 15, y: 6, w: 1, h: 1 },
  { kind: 'estante', x: 6, y: 13, w: 3, h: 1 },
  { kind: 'impresora', x: 14, y: 13, w: 1, h: 1 },
  // Cafetería
  { kind: 'mostrador', x: 23, y: 7, w: 1, h: 4 },
  { kind: 'cafetera', x: 23, y: 7, w: 1, h: 1 },
  ...[[18, 8], [18, 11], [21, 12]].flatMap(([x, y]) => [
    { kind: 'mesita' as const, x, y, w: 1, h: 1 },
    { kind: 'silla' as const, x: x - 1, y, w: 1, h: 1 },
    { kind: 'silla' as const, x: x + 1, y, w: 1, h: 1 },
  ]),
  { kind: 'sofa', x: 22, y: 13, w: 2, h: 1 },
];

// Cada puerta abarca las casillas a ambos lados de la pared; solo por ahí se cambia de sala.
export const DOORS: Rect[] = [
  { x: 7, y: 4, w: 2, h: 2 }, // Recepción y Sala de reuniones
  { x: 3, y: 5, w: 2, h: 2 }, // Recepción y Área de trabajo
  { x: 9, y: 5, w: 2, h: 2 }, // Sala de reuniones y Área de trabajo
  { x: 20, y: 5, w: 2, h: 2 }, // Sala de reuniones y Cafetería
  { x: 15, y: 9, w: 2, h: 2 }, // Área de trabajo y Cafetería
];
type Rect = { x: number; y: number; w: number; h: number };
const inside = (r: Rect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

// Dónde queda alguien tras un paso. Lo usan el servidor y la predicción del navegador, así coinciden.
export function stepTo(p: { id: string; x: number; y: number }, dx: number, dy: number, players: Player[]): [number, number] {
  const x = Math.min(MAP_W - 1, Math.max(0, p.x + dx));
  const y = Math.min(MAP_H - 1, Math.max(0, p.y + dy));
  const taken = players.some((o) => o.online && o.id !== p.id && o.x === x && o.y === y);
  return blockedByFurniture(x, y) || taken || !canCross(p.x, p.y, x, y) ? [p.x, p.y] : [x, y];
}

export function canCross(ax: number, ay: number, bx: number, by: number): boolean {
  return roomAt(ax, ay) === roomAt(bx, by) || DOORS.some((d) => inside(d, ax, ay) && inside(d, bx, by));
}

export function blockedByFurniture(x: number, y: number): boolean {
  return FURNITURE.some((f) => f.kind !== 'silla' && f.kind !== 'alfombra' && inside(f, x, y));
}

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

export const ESTADOS = ['Disponible', 'Ocupado', 'Necesito ayuda'];
export const HELP = 2; // índice de 'Necesito ayuda'

// Habilidades blandas: Player.skills guarda los puntos en este mismo orden.
export const SKILLS = ['Comunicación', 'Colaboración', 'Empatía', 'Organización'];

export interface Mission {
  id: string;
  titulo: string;
  skill: number; // índice en SKILLS
  done: boolean;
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
  estado: number; // índice en ESTADOS, lo elige el jugador
  seq?: number; // último paso procesado, para la predicción del navegador
  messages: number;
  online: boolean;
  vote?: string;
  perfil?: Profile; // el servidor solo se lo envía a su dueño hasta el reporte
  skills: number[];
  missions: Mission[];
  mic?: boolean; // undefined: sin voz conectada
  cafeSince?: number; // desde cuándo está en la Cafetería durante la partida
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
  skills: number[];
  missionsDone: number;
  missionsTotal: number;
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
