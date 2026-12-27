import { CAP, TOES } from '@/lib/mark';

/** Always next to the name, so it says nothing itself */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg className="logo" viewBox="0 0 64 64" width={size} height={size} fill="currentColor" aria-hidden="true">
      {TOES.map(({ x, y, rx, ry, turn }, i) => (
        <g key={x} style={{ '--toe': i } as React.CSSProperties}><ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} /></g>
      ))}
      <path d={CAP} />
    </svg>
  );
}
