'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { show } from '@/lib/gpa';
import type { Semester } from '@/lib/report';

const HEIGHT = 196;
const PAD = { top: 14, right: 44, bottom: 26, left: 26 };
const short = (term: string) => `${term.split(' ')[0].slice(0, 2)} ${term.slice(-2)}`;

/** The overall GPA as a line, and each semester's own GPA as a dot */
export function GpaChart({ list }: { list: Semester[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  const lowest = Math.min(...list.flatMap(s => [s.own.gpa, s.overall.gpa]));
  const floor = lowest >= 2 ? 2 : lowest >= 1 ? 1 : 0;
  const step = list.length > 1 ? (width - PAD.left - PAD.right) / (list.length - 1) : 0;
  const x = (i: number) => PAD.left + (list.length > 1 ? i * step : (width - PAD.left - PAD.right) / 2);
  const y = (gpa: number) => PAD.top + (4 - gpa) / (4 - floor) * (HEIGHT - PAD.top - PAD.bottom);
  const last = list.length - 1;
  // every label when they fit, else every second or third, always with the last one
  const every = Math.max(1, Math.ceil(40 / Math.max(step, 1)));
  const picked = active === null ? null : list[active];

  return (
    <div className="gpa-chart" ref={root}>
      <ul className="key" aria-hidden="true"><li data-line>Overall</li><li data-dot>Each semester</li></ul>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`GPA by semester: ${list.map(s => `${s.term} ${show(s.own.gpa)}, overall ${show(s.overall.gpa)}`).join('; ')}`}
          onPointerLeave={() => setActive(null)}>
          {Array.from({ length: 5 - floor }, (_, i) => floor + i).map(gpa => (
            <g key={gpa} className="grid"><line x1={PAD.left} x2={width - PAD.right} y1={y(gpa)} y2={y(gpa)} /><text x={0} y={y(gpa) + 4}>{gpa}.0</text></g>
          ))}
          {active !== null && <line className="cross" x1={x(active)} x2={x(active)} y1={PAD.top} y2={HEIGHT - PAD.bottom} />}
          <path className="trend" pathLength={1} d={list.map((s, i) => `${i ? 'L' : 'M'}${x(i)} ${y(s.overall.gpa)}`).join(' ')} />
          {list.map((s, i) => <circle key={s.term} className="own" cx={x(i)} cy={y(s.own.gpa)} r={active === i ? 6 : 4.5} />)}
          <circle className="end" cx={x(last)} cy={y(list[last].overall.gpa)} r={4.5} />
          <text className="end-label" x={x(last) + 10} y={y(list[last].overall.gpa) + 4}>{list[last].overall.gpa.toFixed(2)}</text>
          {list.map((s, i) => (last - i) % every === 0 && <text key={s.term} className="tick" x={x(i)} y={HEIGHT - 6} textAnchor="middle">{short(s.term!)}</text>)}
          {list.map((s, i) => (
            <rect key={s.term} x={x(i) - Math.max(step, 44) / 2} y={0} width={Math.max(step, 44)} height={HEIGHT} fill="transparent"
              onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
          ))}
        </svg>
      )}
      {picked && (
        <p className="tooltip" style={{ left: Math.min(Math.max(x(active!), 74), width - 74) }}>
          <b>{picked.term}</b><span>Semester {show(picked.own.gpa)}</span><span>Overall {show(picked.overall.gpa)}</span>
        </p>
      )}
    </div>
  );
}
