import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { CAP, TOES } from './mark';
import type { Shape } from './shapes';

export const size = { width: 1200, height: 630 };
const EDGE = 56;
const MAX_ROWS = 6;

/** The picture shown when a page is shared: its title above the outline of a degree map */
export async function previewImage({ title, line, shape }: { title: string; line: string; shape: Shape }) {
  const font = (name: string) => readFile(join(process.cwd(), 'lib', name));
  const [bold, text] = await Promise.all([font('og-title.ttf'), font('og-text.ttf')]);

  const columns = shape.terms.slice(0, 8).map(rows => rows.slice(0, MAX_ROWS));
  const gap = 34;
  const w = (size.width - EDGE * 2 - gap * (columns.length - 1)) / columns.length;
  const h = 36;
  const top = 334;
  const at = (id: string) => {
    const [c, r] = id.split('-').map(Number);
    return c < columns.length && r < columns[c].length ? { x: EDGE + c * (w + gap), y: top + r * (h + 9) } : null;
  };

  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#c8102e', color: '#fff', padding: `44px ${EDGE}px`, position: 'relative' }}>
      <div style={{ fontFamily: 'Title', fontSize: title.length > 34 ? 84 : title.length > 22 ? 112 : 136, lineHeight: .92, letterSpacing: '-0.01em', display: 'flex' }}>{title}</div>
      <div style={{ fontFamily: 'Text', fontSize: 31, marginTop: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>{line}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <svg width={46} height={46} viewBox="0 0 64 64" fill="#fff">
            {TOES.map(({ x, y, rx, ry, turn }) => <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} />)}
            <path d={CAP} />
          </svg>
          CougarDegree
        </span>
      </div>
      <svg width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {shape.links.map(([from, to]) => {
          const a = at(from), b = at(to);
          if (!a || !b) return null;
          const [x1, y1, x2, y2] = [a.x + w, a.y + h / 2, b.x, b.y + h / 2];
          const bend = (x2 - x1) / 2;
          return <path key={from + to} d={`M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`} fill="none" stroke="#fff" strokeOpacity={.7} strokeWidth={2} />;
        })}
      </svg>
      {columns.flatMap((rows, c) => rows.map((label, r) => {
        const { x, y } = at(`${c}-${r}`)!;
        return (
          <div key={`${c}-${r}`} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 4, display: 'flex', alignItems: 'center', paddingLeft: 9,
            fontFamily: 'Text', fontSize: 19, background: label ? '#fff' : '#c8102e', color: '#14171a', border: label ? 'none' : '2px solid rgba(255,255,255,.5)' }}>{label}</div>
        );
      }))}
    </div>,
    { ...size, fonts: [{ name: 'Title', data: bold, weight: 800 }, { name: 'Text', data: text, weight: 600 }] }
  );
}
