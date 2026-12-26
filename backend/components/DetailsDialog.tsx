'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import type { DegreeMap } from '@/lib/degreeMap';
import type { CourseName } from '@/lib/majors';
import { courseUrl, plural, rowLabel } from '@/lib/names';
import type { Courses } from '@/lib/types';
import type { RowState } from './CourseBoard';

type Props = {
  id: string | null;
  map: DegreeMap;
  courses: Courses;
  core: Record<string, CourseName[]>;
  state?: RowState;
  choice?: number;
  used?: string;
  /** Credits passed so far */
  credits: number;
  onChoice: (id: string, choice: number) => void;
  onUse: (id: string, code: string | null) => void;
  onToggle: (id: string) => void;
  onClose: () => void;
};

export function DetailsDialog({ id, map, courses, core, state, choice, used, credits, onChoice, onUse, onToggle, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (id) dialog.current?.showModal();
    else dialog.current?.close();
  }, [id]);

  const node = id ? map.byId.get(id) : undefined;
  const opens = node ? map.opens.get(node.id)!.map(other => map.byId.get(other)!) : [];
  const options = node?.item.options ?? [];
  const approved = node?.item.core ? core[node.item.core] ?? [] : [];

  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="sheet-title" onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      {node && (
        <div className="sheet-body">
          <header>
            <div>
              <h2 id="sheet-title">{rowLabel(node, choice) || node.title}</h2>
              <p>{node.codes.length > 0 && options.length === 1 ? `${node.title}, ` : ''}{plural(node.credits, 'credit')}
                {node.item.creditsMax ? ` (up to ${node.item.creditsMax})` : ''}</p>
            </div>
            <button type="button" className="button-quiet" onClick={onClose}>Close</button>
          </header>

          <button type="button" className="button" onClick={() => { onToggle(node.id); onClose(); }}>
            {state === 'passed' ? 'I have not passed this' : 'I passed this'}
          </button>

          {state === 'locked' && Math.max(node.standing, node.level) > credits && (
            <p>UH puts this later in the degree. It opens here at about {Math.max(node.standing, node.level)} credits.</p>
          )}

          {options.length > 1 && (
            <fieldset>
              <legend>Pick one</legend>
              {options.map((codes, i) => (
                <label key={codes.join()}>
                  <input type="radio" name="option" checked={codes.join() === node.codes.join()} onChange={() => onChoice(node.id, i)} />
                  <span><b>{codes.join(' + ')}</b> {codes.map(code => courses[code]?.title).join(' + ')}</span>
                </label>
              ))}
            </fieldset>
          )}

          {node.codes.map(code => (
            <section key={code}>
              {node.codes.length > 1 && <h3>{code} {courses[code]?.title}</h3>}
              <h4>Prerequisites</h4>
              <p>{courses[code]?.prerequisites
                || (courses[code]?.year === 'map' ? 'Not in the catalog data I have. Check it in the UH catalog.' : 'None listed.')}</p>
              <p className="sheet-links">
                <Link href={courseUrl(code)}>Everything about {code}</Link>
                <a href={`https://cougargrades.io/c/${encodeURIComponent(code)}`}>Past grades on CougarGrades</a>
              </p>
            </section>
          ))}

          {opens.length > 0 && (
            <section>
              <h4>Needed for</h4>
              <ul className="sheet-list">
                {opens.map(other => <li key={other.id}><b>{rowLabel(other)}</b> {other.title}</li>)}
              </ul>
            </section>
          )}

          {approved.length > 0 && (
            <fieldset>
              <legend>Approved courses for this core area</legend>
              {approved.map(([code, title]) => (
                <label key={code}>
                  <input type="radio" name="core" checked={used === code} onChange={() => onUse(node.id, code)} />
                  <span><b>{code}</b> {title}</span>
                </label>
              ))}
              {used && <button type="button" className="button-quiet" onClick={() => onUse(node.id, null)}>Clear my pick</button>}
            </fieldset>
          )}
          {options.length === 0 && approved.length === 0 && (
            <p>UH leaves this one open. Your department or advisor has the list of courses that count.</p>
          )}
        </div>
      )}
    </dialog>
  );
}
