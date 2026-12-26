'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Shape } from '@/lib/shapes';

const MAX_ROWS = 7;

/** A degree map that changes shape when another major is picked: blocks glide to their new place and arrows redraw */
export function HeroMap({ id, shape }: { id: string; shape: Shape }) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  const { width, height } = size;
  const columns = shape.terms.slice(0, 9);
  const gap = width < 640 ? 14 : Math.min(56, width * .034);
  const w = (width - gap * (columns.length - 1)) / columns.length;
  const tall = Math.max(...columns.map(rows => Math.min(rows.length, MAX_ROWS)));
  const h = Math.min(46, height / tall - 8);
  const place = (key: string) => {
    const [c, r] = key.split('-').map(Number);
    const rows = Math.min(columns[c]?.length ?? 0, MAX_ROWS);
    if (r >= rows) return null;
    return { x: c * (w + gap), y: (height - rows * (h + 8) + 8) / 2 + r * (h + 8) };
  };
  // the same number of blocks for every major, so each one has somewhere to glide from
  const blocks = Array.from({ length: 9 * MAX_ROWS }, (_, i) => `${Math.floor(i / MAX_ROWS)}-${i % MAX_ROWS}`);

  return (
    <div ref={root} className="hero-map" aria-hidden="true">
      {width > 0 && (
        <>
          <svg key={id} width={width} height={height}>
            {shape.links.map(([from, to]) => {
              const a = place(from), b = place(to);
              if (!a || !b) return null;
              const [x1, y1, x2, y2] = [a.x + w, a.y + h / 2, b.x - 1, b.y + h / 2];
              const bend = Math.max(8, (x2 - x1) / 2);
              return (
                <g key={`${from}${to}`} style={{ '--column': Number(to.split('-')[0]) } as React.CSSProperties}>
                  <path className="line" pathLength={1} d={`M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`} />
                  <path className="head" d={`M${x2 - 5} ${y2 - 3.5} L${x2} ${y2} L${x2 - 5} ${y2 + 3.5}`} />
                </g>
              );
            })}
          </svg>
          {blocks.map(key => {
            const [c, r] = key.split('-').map(Number);
            const spot = place(key);
            const label = columns[c]?.[r] ?? '';
            const { x, y } = spot ?? { x: Math.min(c, columns.length - 1) * (w + gap), y: height / 2 - h / 2 };
            return (
              <span key={key} className={`hero-block${label ? '' : ' slot'}`} data-off={!spot || undefined}
                style={{ width: w, height: h, transform: `translate(${x}px, ${y}px)${spot ? '' : ' scale(.6)'}`, '--column': c } as React.CSSProperties}>
                {w > 74 && <span key={label}>{label}</span>}
              </span>
            );
          })}
        </>
      )}
    </div>
  );
}
