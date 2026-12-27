import type { Level } from '@/lib/grades';

const FILLED = { low: 1, medium: 2, high: 3 } as const;

/** Three bars, like a signal. Always next to words that say the same. */
export function Meter({ level }: { level: Level }) {
  return (
    <svg className="meter" viewBox="0 0 15 12" width="15" height="12" aria-hidden="true">
      {[0, 1, 2].map(i => <rect key={i} x={i * 5.5} y={8 - i * 4} width="4" height={4 + i * 4} rx=".75" opacity={i < FILLED[level] ? 1 : .28} />)}
    </svg>
  );
}
