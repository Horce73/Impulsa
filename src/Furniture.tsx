import type { Furniture as F } from '../shared/types.ts';
import { FURNITURE, MAP_H, MAP_W } from '../shared/types.ts';

const WOOD = '#c9a77c';
const WOOD_EDGE = '#8c6f4a';
const DARK = '#2b2f36';

// Cada mueble se dibuja dentro de su rectángulo, en unidades de casilla.
function Piece({ f }: { f: F }) {
  const { x, y, w, h } = f;
  const cx = x + w / 2;
  const cy = y + h / 2;
  switch (f.kind) {
    case 'mesa':
      return <rect x={x + 0.1} y={y + 0.15} width={w - 0.2} height={h - 0.3} rx="0.35" fill={WOOD} stroke={WOOD_EDGE} strokeWidth="0.06" />;
    case 'escritorio':
      return (
        <g>
          <rect x={x + 0.05} y={y + 0.1} width={w - 0.1} height={h - 0.25} rx="0.1" fill="#d8c3a0" stroke={WOOD_EDGE} strokeWidth="0.05" />
          <rect x={cx - 0.45} y={y + 0.2} width="0.9" height="0.18" rx="0.04" fill={DARK} />
          <rect x={cx - 0.35} y={y + 0.5} width="0.7" height="0.12" rx="0.03" fill="#8a8f98" />
        </g>
      );
    case 'silla':
      return <rect x={cx - 0.28} y={cy - 0.28} width="0.56" height="0.56" rx="0.18" fill="#8a8f98" stroke="#6b7079" strokeWidth="0.05" />;
    case 'mesita':
      return <circle cx={cx} cy={cy} r="0.4" fill={WOOD} stroke={WOOD_EDGE} strokeWidth="0.05" />;
    case 'planta':
      return (
        <g>
          <circle cx={cx} cy={cy} r="0.3" fill="#a0522d" />
          <circle cx={cx - 0.18} cy={cy - 0.12} r="0.26" fill="#4d7a3a" />
          <circle cx={cx + 0.18} cy={cy - 0.1} r="0.24" fill="#5e8f47" />
          <circle cx={cx} cy={cy + 0.12} r="0.24" fill="#4d7a3a" />
        </g>
      );
    case 'mostrador':
      return <rect x={x + 0.1} y={y + 0.05} width={w - 0.2} height={h - 0.1} rx="0.12" fill="#b39b7a" stroke={WOOD_EDGE} strokeWidth="0.06" />;
    case 'cafetera':
      return (
        <g>
          <rect x={cx - 0.25} y={cy - 0.3} width="0.5" height="0.6" rx="0.08" fill={DARK} />
          <circle cx={cx} cy={cy + 0.05} r="0.1" fill="#d9d4ca" />
        </g>
      );
    case 'pizarra':
      return <rect x={x + 0.1} y={y + 0.1} width={w - 0.2} height="0.3" rx="0.05" fill="#fbfaf7" stroke="#7d828a" strokeWidth="0.07" />;
  }
}

export function FurnitureLayer() {
  return (
    <svg className="furniture" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" aria-hidden="true">
      {FURNITURE.map((f, i) => <Piece key={i} f={f} />)}
    </svg>
  );
}
