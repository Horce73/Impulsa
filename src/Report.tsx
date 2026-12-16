import type { Report as R } from '../shared/types.ts';
import { SKILLS } from '../shared/types.ts';
import { clock } from './App.tsx';

export function Report({ report: r }: { report: R }) {
  const perfiles = r.players.some((p) => p.perfil);
  return (
    <article className="card report">
      <h2>Reporte de coaching</h2>
      <dl className="facts">
        <div><dt>Duración de la partida</dt><dd>{clock(r.durationSec * 1000)}</dd></div>
        <div><dt>Líder elegido</dt><dd>{r.leaderName ? `${r.leaderName} (${r.leaderVotes} de ${r.voters} votos, en ${r.voteSec} s)` : 'Sin líder'}</dd></div>
        <div><dt>Tareas a tiempo</dt><dd>{r.tasksOnTime} de {r.tasksTotal}</dd></div>
        <div><dt>Tareas atrasadas o sin terminar</dt><dd>{r.tasksLate} atrasadas, {r.tasksOpen} sin terminar</dd></div>
        <div><dt>Reacción al imprevisto</dt><dd>{r.eventReactionSec === null ? 'Sin reacción registrada' : `${r.eventReactionSec} s`}</dd></div>
      </dl>

      <h3>Qué trabajar</h3>
      <ul className="notes">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>

      <h3>Por persona</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th scope="col">Persona</th>{perfiles && <th scope="col">Perfil</th>}<th scope="col">Mensajes</th><th scope="col">Tareas hechas</th><th scope="col">Estrés promedio (1 a 5)</th><th scope="col">Misiones</th>{SKILLS.map((k) => <th key={k} scope="col">{k}</th>)}</tr>
          </thead>
          <tbody>
            {r.players.map((p) => (
              <tr key={p.name}>
                <th scope="row">{p.name}{p.leader && ' · líder'}</th>
                {perfiles && <td>{p.perfil ?? 'sin perfil'}</td>}
                <td>{p.messages}</td>
                <td>{p.tasksDone}</td>
                <td>{p.stressAvg === null ? 'sin datos' : p.stressAvg.toFixed(1)}</td>
                <td>{p.missionsDone} de {p.missionsTotal}</td>
                {SKILLS.map((k, i) => <td key={k}>{p.skills[i]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">El estrés es autoevaluado por cada persona durante la partida. Las habilidades blandas son puntos que el juego suma por acciones: mensajes, tareas aceptadas y a tiempo, apoyar a quien pidió ayuda y misiones cumplidas.</p>
    </article>
  );
}
