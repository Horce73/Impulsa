import type { Look } from '../shared/avatar.ts';
import { HAIR_COLORS, OUTFITS, SKIN } from '../shared/avatar.ts';

// Personaje visto de frente, mirando hacia `dir` (1 derecha, -1 izquierda).
export function Character({ look, dir = 1, leader = false }: { look: Look; dir?: number; leader?: boolean }) {
  const skin = SKIN[look.skin].color;
  const hair = HAIR_COLORS[look.hairColor].color;
  const cloth = OUTFITS[look.outfit].color;
  return (
    <svg viewBox="0 0 24 32" className="character" aria-hidden="true">
      {/* El líder lleva un anillo en el piso con el color de acento. */}
      <ellipse cx="12" cy="30.3" rx={leader ? 9 : 7} ry={leader ? 2.2 : 1.5} fill={leader ? 'none' : 'rgba(0,0,0,0.18)'}
        stroke={leader ? 'var(--accent)' : 'none'} strokeWidth="1.4" />
      <g transform={dir < 0 ? 'translate(24 0) scale(-1 1)' : undefined}>
        {/* Las clases limb-a y limb-b se balancean en contrafase al caminar (styles.css). */}
        <rect className="limb-a" x="8.5" y="23" width="3" height="7" rx="1" fill="#2b2f36" />
        <rect className="limb-b" x="12.5" y="23" width="3" height="7" rx="1" fill="#2b2f36" />
        <g className="limb-b">
          <rect x="4.2" y="15" width="2.6" height="8" rx="1.3" fill={cloth} />
          <circle cx="5.5" cy="23.4" r="1.3" fill={skin} />
        </g>
        <g className="limb-a">
          <rect x="17.2" y="15" width="2.6" height="8" rx="1.3" fill={cloth} />
          <circle cx="18.5" cy="23.4" r="1.3" fill={skin} />
        </g>
        <rect x="6" y="14" width="12" height="11" rx="3" fill={cloth} />
        {look.hair === 1 && <rect x="6.3" y="7" width="11.4" height="9" rx="2.5" fill={hair} />}
        <circle cx="12" cy="9" r="5.5" fill={skin} />
        <circle cx="10.9" cy="9.4" r="0.75" fill="#1f2328" />
        <circle cx="14.3" cy="9.4" r="0.75" fill="#1f2328" />
        {look.hair === 0 && <path d="M6.4 8.6 A5.6 5.6 0 0 1 17.6 8.6 Q15 6.6 12 7 Q9 6.8 6.4 8.6Z" fill={hair} />}
        {look.hair === 1 && <path d="M6.3 9.4 A5.7 5.7 0 0 1 17.7 9.4 Q14.5 6.6 11 7.2 Q8.4 7.6 6.3 9.4Z" fill={hair} />}
        {look.hair === 2 && (
          <g fill={hair}>
            <circle cx="7.4" cy="6.8" r="2.2" /><circle cx="9.6" cy="4.6" r="2.3" /><circle cx="12.4" cy="3.9" r="2.3" />
            <circle cx="15" cy="4.7" r="2.3" /><circle cx="16.8" cy="7" r="2.1" />
          </g>
        )}
      </g>
    </svg>
  );
}
