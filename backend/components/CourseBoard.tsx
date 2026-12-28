'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import type { DegreeMap } from '@/lib/degreeMap';
import { levelOf, type Weight } from '@/lib/grades';
import { rowLabel } from '@/lib/names';
import { Meter } from './Meter';

export type Column = { key: string; title: string; note: string; weight?: Weight; ids: string[] };
export type RowState = 'passed' | 'open' | 'locked';
type Props = {
  map: DegreeMap;
  columns: Column[];
  states: Record<string, RowState>;
  used: Record<string, string>;
  /** The professor picked for a course */
  profs: Record<string, string>;
  choices: Record<string, number>;
  /** What a row is for besides the major, such as "Mathematics minor" */
  tags: ReadonlyMap<string, string>;
  /** Rows that move graduation when they are put off */
  urgent?: ReadonlySet<string>;
  /** Rows in a semester where they do not fit, and why */
  trouble: ReadonlyMap<string, string>;
  label: string;
  /** Tapping a card */
  onCard: (id: string) => void;
  onDetails: (id: string) => void;
  /** Marks a whole semester, only on the map */
  onColumn?: (ids: string[]) => void;
  /** Dropping a card on another semester, only on the plan */
  onMove?: (id: string, term: string) => void;
};
type Arrow = { key: string; from: string; to: string; line: string; head: string; column: number };

const SETTLE = { type: 'spring', stiffness: 260, damping: 32, mass: .9 } as const;
const SETTLE_MS = 620;
const STRUGGLED = { low: 'Few past students struggled', medium: 'Some past students struggled', high: 'Many past students struggled' };

export function CourseBoard({ map, columns, states, used, profs, choices, tags, urgent, trouble, label, onCard, onDetails, onColumn, onMove }: Props) {
  const still = useReducedMotion();
  const board = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<string, HTMLElement>());
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [drawn, setDrawn] = useState(false);
  const [traced, setTraced] = useState<string | null>(null);
  const [passedOpen, setPassedOpen] = useState(false);
  const [over, setOver] = useState<string | null>(null);
  const [mouse, setMouse] = useState(false);
  const dragged = useRef(false);

  // The layout only changes when rows move to other columns, not when one is marked as passed
  const layout = columns.map(c => `${c.key}:${c.ids.join()}`).join('|');

  // Arrows follow the real position of each card. Offsets, unlike getBoundingClientRect, ignore running animations.
  const measure = () => {
    const root = board.current;
    if (!root) return;
    // on a phone the semesters are stacked and the arrows run down the left side
    const stacked = getComputedStyle(root).flexDirection === 'column';
    const columnOf = new Map(columns.flatMap((column, i) => column.ids.map(id => [id, i] as const)));
    const box = (id: string) => {
      const card = cards.current.get(id)!;
      return { left: card.offsetLeft, right: card.offsetLeft + card.offsetWidth, y: card.offsetTop + card.offsetHeight / 2, height: card.offsetHeight };
    };
    const links = map.nodes.flatMap(node => [...new Set(node.needs.flat().map(n => n.node))]
      .filter(from => cards.current.get(from)?.offsetParent && cards.current.get(node.id)?.offsetParent)
      .filter(from => !(columnOf.get(from) === columnOf.get(node.id) && columns[columnOf.get(from)!].key === 'passed'))
      .map(from => ({ from, to: node.id, a: box(from), b: box(node.id) })));

    // several arrows on one card leave and arrive at slightly different heights
    const offset = (link: typeof links[number], end: 'from' | 'to') => {
      const [far, near] = end === 'from' ? ['b', 'a'] as const : ['a', 'b'] as const;
      const group = links.filter(other => other[end] === link[end]).sort((x, y) => x[far].y - y[far].y);
      const gap = Math.min(9, (link[near].height - 16) / group.length);
      return (group.indexOf(link) - (group.length - 1) / 2) * gap;
    };
    setSize({ width: root.offsetWidth, height: root.offsetHeight });
    setArrows(links.map(link => {
      const { a, b, from, to } = link;
      const ay = a.y + offset(link, 'from');
      const by = b.y + offset(link, 'to');
      if (stacked) {
        // longer arrows run further out, so they do not hide the short ones
        const lane = a.left - 9 - Math.min(3, Math.floor(Math.abs(by - ay) / 260)) * 6;
        const turn = by > ay ? 5 : -5;
        const tip = b.left - 1;
        return {
          key: `${from}>${to}`, from, to, column: columnOf.get(to)!, head: `M${tip - 5} ${by - 3.5} L${tip} ${by} L${tip - 5} ${by + 3.5}`,
          line: `M${a.left} ${ay} H${lane + 5} Q${lane} ${ay} ${lane} ${ay + turn} V${by - turn} Q${lane} ${by} ${lane + 5} ${by} H${tip}`
        };
      }
      const same = columnOf.get(from) === columnOf.get(to);
      const tip = b.left - 1;
      const bend = Math.max(16, (b.left - a.right) / 2);
      const line = same
        ? `M${a.left} ${ay} C${a.left - 20} ${ay} ${b.left - 20} ${by} ${tip} ${by}`
        : `M${a.right} ${ay} C${a.right + bend} ${ay} ${b.left - bend} ${by} ${tip} ${by}`;
      return { key: `${from}>${to}`, from, to, column: columnOf.get(to)!, line, head: `M${tip - 6} ${by - 4} L${tip} ${by} L${tip - 6} ${by + 4}` };
    }));
  };

  useLayoutEffect(() => {
    setDrawn(false);
    measure();
    const timer = setTimeout(() => { measure(); setDrawn(true); }, still ? 0 : SETTLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, choices, passedOpen]);

  useEffect(() => {
    const query = matchMedia('(hover: hover) and (pointer: fine)');
    const listen = () => setMouse(query.matches);
    listen();
    query.addEventListener('change', listen);
    return () => query.removeEventListener('change', listen);
  }, []);

  const termAt = (event: MouseEvent | TouchEvent | PointerEvent) => {
    if (!('clientX' in event)) return null;
    const { clientX: x, clientY: y } = event;
    const term = document.elementsFromPoint(x, y).map(element => element.closest<HTMLElement>('.term[data-term]')).find(Boolean);
    return term?.dataset.term ?? null;
  };

  useEffect(() => {
    const observer = new ResizeObserver(() => measure());
    observer.observe(board.current!);
    document.fonts.ready.then(measure);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout]);

  // Everything a course needs and everything it leads to
  const linked = new Set<string>();
  if (traced) {
    const follow = (id: string, next: (id: string) => string[]) => next(id).forEach(other => {
      if (!linked.has(other)) { linked.add(other); follow(other, next); }
    });
    follow(traced, id => map.byId.get(id)!.needs.flat().map(n => n.node));
    follow(traced, id => map.opens.get(id)!);
    linked.add(traced);
  }

  return (
    <motion.div className="board-scroll" layoutScroll role="group" aria-label={label} tabIndex={-1}>
      <div ref={board} className={`board${traced ? ' tracing' : ''}`} style={{ '--columns': columns.length } as React.CSSProperties}>
        <svg className={drawn ? 'arrows drawn' : 'arrows'} width={size.width} height={size.height} aria-hidden="true">
          {arrows.map(({ key, from, to, line, head, column }) => (
            <g key={key} style={{ '--column': column } as React.CSSProperties}
              data-state={states[from] !== 'passed' ? 'locked' : states[to] === 'passed' ? 'passed' : 'open'}
              className={traced && linked.has(from) && linked.has(to) ? 'on' : undefined}>
              <path className="line" d={line} pathLength={1} /><path className="head" d={head} />
            </g>
          ))}
        </svg>
        <LayoutGroup>
          <AnimatePresence initial={false} mode="popLayout">
            {columns.map((column, c) => (
              <motion.section key={column.key} className={`term${over === column.title ? ' over' : ''}`} aria-label={`${column.title}, ${column.note}${column.weight ? `, ${column.weight}` : ''}`}
                data-term={column.weight && column.title} data-folded={column.key === 'passed' && !passedOpen || undefined}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .25 }}>
                <header>
                  <h3>{column.title}<span>{column.note}{column.weight && <em data-weight={column.weight}>{column.weight}</em>}</span></h3>
                  {onColumn && (
                    <button type="button" className="link" aria-label={`${column.ids.every(id => states[id] === 'passed') ? 'Clear all' : 'Passed all'} of ${column.title}`} onClick={() => onColumn(column.ids)}>
                      {column.ids.every(id => states[id] === 'passed') ? 'Clear' : 'Passed all'}
                    </button>
                  )}
                  {column.key === 'passed' && <button type="button" className="link fold" aria-expanded={passedOpen} onClick={() => setPassedOpen(!passedOpen)}>{passedOpen ? 'Hide' : 'Show'}</button>}
                </header>
                <ul>
                  {column.ids.map((id, i) => {
                    const node = map.byId.get(id)!;
                    const code = rowLabel(node, choices[id]);
                    const state = states[id];
                    const course = used[id];
                    const wanted = (course ? [course] : node.codes).flatMap(taken => profs[taken] ?? []);
                    return (
                      <motion.li key={id} layoutId={id} transition={still ? { duration: 0 } : { ...SETTLE, delay: Math.min(.25, c * .025 + i * .01) }}
                        ref={element => {
                          if (!element) return;
                          cards.current.set(id, element);
                          return () => { if (cards.current.get(id) === element) cards.current.delete(id); };
                        }}
                        drag={Boolean(onMove) && mouse && state !== 'passed'} dragSnapToOrigin dragElastic={1} dragMomentum={false} whileDrag={{ scale: 1.05, zIndex: 9, cursor: 'grabbing' }}
                        onDragStart={() => { dragged.current = true; setTraced(null); }}
                        onDrag={event => setOver(termAt(event))}
                        onDragEnd={event => {
                          const term = termAt(event);
                          setOver(null);
                          setTimeout(() => { dragged.current = false; });
                          if (term && term !== column.title) onMove?.(id, term);
                        }}
                        onClickCapture={event => { if (dragged.current) { event.stopPropagation(); event.preventDefault(); } }}
                        className={`card${onMove ? ' in-plan' : ''}${node.item.options ? '' : ' slot'}${traced && !linked.has(id) ? ' dim' : ''}`} data-state={state}
                        style={{ '--column': c, '--row': i } as React.CSSProperties}
                        onPointerEnter={event => { if (event.pointerType === 'mouse' && !dragged.current) setTraced(id); }}
                        onPointerLeave={() => setTraced(null)}>
                        <button type="button" className="card-main" aria-pressed={onMove ? undefined : state === 'passed'} onClick={() => onCard(id)}
                          onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setTraced(id); }} onBlur={() => setTraced(null)}>
                          {code && <span className="card-code">{code}</span>}
                          {node.rate !== null && <span className="card-level"><Meter level={levelOf(node.rate)} /><span className="sr-only">{STRUGGLED[levelOf(node.rate)]}</span></span>}
                          {node.title !== code && <span className="card-name">{node.title}</span>}
                          {course && <span className="card-note">{course}</span>}
                          {onMove && wanted.length > 0 && <span className="card-with">with {[...new Set(wanted)].join(' and ')}</span>}
                          {tags.has(id) && <span className="card-with">for {tags.get(id)}</span>}
                          {trouble.has(id) && <span className="card-note" data-wrong>{trouble.get(id)}</span>}
                          {urgent?.has(id) && !trouble.has(id) && <span className="card-note">Can&apos;t wait</span>}
                          <span className="sr-only">{{ passed: 'Passed', open: 'Open to you', locked: 'Not open yet' }[state]}</span>
                        </button>
                        {!onMove && (
                          <button type="button" className="card-more" title="Grades, professors and prerequisites" aria-label={`Info about ${code || node.title}`} onClick={() => onDetails(id)}>
                            <span aria-hidden="true">Info</span>
                          </button>
                        )}
                      </motion.li>
                    );
                  })}
                </ul>
              </motion.section>
            ))}
          </AnimatePresence>
        </LayoutGroup>
      </div>
    </motion.div>
  );
}
