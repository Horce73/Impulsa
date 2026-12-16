import type { Furniture as F } from '../shared/types.ts';
import { DOORS, FURNITURE, MAP_H, MAP_W, roomAt } from '../shared/types.ts';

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
    case 'alfombra':
      return <rect x={x + 0.2} y={y + 0.2} width={w - 0.4} height={h - 0.4} rx="0.2" fill="#d9c9b0" fillOpacity="0.6" stroke="#b9ae9b" strokeWidth="0.05" strokeDasharray="0.15 0.1" />;
    case 'sofa':
      return (
        <g>
          <rect x={x + 0.1} y={y + 0.1} width={w - 0.2} height={h - 0.2} rx="0.25" fill="#6f7f8f" />
          <rect x={x + 0.25} y={y + 0.25} width={w - 0.5} height={h - 0.5} rx="0.15" fill="#8a99a8" />
        </g>
      );
    case 'estante':
      return (
        <g>
          <rect x={x + 0.05} y={y + 0.3} width={w - 0.1} height="0.6" fill={WOOD_EDGE} />
          {Array.from({ length: w * 3 }, (_, i) => (
            <rect key={i} x={x + 0.15 + i * 0.32} y={y + 0.38} width="0.2" height="0.44" fill={['#3d5a99', '#b4441f', '#2f6f5e'][i % 3]} />
          ))}
        </g>
      );
    case 'impresora':
      return (
        <g>
          <rect x={cx - 0.38} y={cy - 0.25} width="0.76" height="0.55" rx="0.08" fill="#d9d4ca" stroke="#7d828a" strokeWidth="0.05" />
          <rect x={cx - 0.25} y={cy - 0.38} width="0.5" height="0.18" fill="#fbfaf7" stroke="#7d828a" strokeWidth="0.04" />
        </g>
      );
  }
}

// Hueco en la pared con marcos a los lados; la pared es vertical si la puerta une salas a izquierda y derecha.
function Door({ d }: { d: (typeof DOORS)[number] }) {
  const vertical = roomAt(d.x, d.y) !== roomAt(d.x + 1, d.y);
  const [x, y] = vertical ? [d.x + 1, d.y] : [d.x, d.y + 1];
  return vertical ? (
    <g>
      <rect x={x - 0.12} y={y + 0.1} width="0.24" height={d.h - 0.2} fill="#f5f2ec" />
      <rect x={x - 0.15} y={y + 0.05} width="0.3" height="0.08" fill={WOOD_EDGE} />
      <rect x={x - 0.15} y={y + d.h - 0.13} width="0.3" height="0.08" fill={WOOD_EDGE} />
    </g>
  ) : (
    <g>
      <rect x={x + 0.1} y={y - 0.12} width={d.w - 0.2} height="0.24" fill="#f5f2ec" />
      <rect x={x + 0.05} y={y - 0.15} width="0.08" height="0.3" fill={WOOD_EDGE} />
      <rect x={x + d.w - 0.13} y={y - 0.15} width="0.08" height="0.3" fill={WOOD_EDGE} />
    </g>
  );
}

export function FurnitureLayer() {
  return (
    <svg className="furniture" viewBox={`0 0 ${MAP_W} ${MAP_H}`} preserveAspectRatio="none" aria-hidden="true">
      {DOORS.map((d, i) => <Door key={`d${i}`} d={d} />)}
      {FURNITURE.map((f, i) => <Piece key={i} f={f} />)}
    </svg>
  );
}
