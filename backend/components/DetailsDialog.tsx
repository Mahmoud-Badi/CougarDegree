'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { DegreeMap } from '@/lib/degreeMap';
import { rateOf, struggled, type GradesByCourse, type Professor } from '@/lib/grades';
import { findCourses, type CourseName } from '@/lib/majors';
import { courseUrl, lowerFirst, plural, rowLabel } from '@/lib/names';
import type { Courses } from '@/lib/types';
import { Combobox } from './Combobox';
import type { RowState } from './CourseBoard';
import { GradeSummary, runsText } from './GradeSummary';
import { Professors } from './Professors';
import { loadJson } from './useJson';

type Props = {
  id: string | null;
  /** Every course, to fill an open row with */
  names: CourseName[] | null;
  onNames: () => void;
  map: DegreeMap;
  courses: Courses;
  core: Record<string, CourseName[]>;
  grades: GradesByCourse;
  /** The semester it is planned in, what is wrong with that, and where else it can go */
  term?: string;
  why?: string;
  targets?: { name: string; why?: string }[];
  onMove: (term: string) => void;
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

export function DetailsDialog({ id, names, onNames, map, courses, core, grades, term, why, targets, onMove, state, choice, used, credits, onChoice, onUse, onToggle, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (id) dialog.current?.showModal();
    else dialog.current?.close();
  }, [id]);

  const node = id ? map.byId.get(id) : undefined;
  const opens = node ? map.opens.get(node.id)!.map(other => map.byId.get(other)!) : [];
  const options = node?.item.options ?? [];
  const share = (code: string) => grades[code]?.counts ? struggled(grades[code].counts) : null;
  // the core courses fewest students struggled in come first, the ones without recent grades last
  const approved = (node?.item.core ? core[node.item.core] ?? [] : []).toSorted(([a], [b]) => (share(a) ?? 2) - (share(b) ?? 2));
  const percent = (rate: number | null) => rate === null ? '' : `${Math.round(rate * 100)}%`;
  const shown = used ? [used] : node?.codes ?? [];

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

          <button type="button" className={state === 'passed' ? 'button-quiet' : 'button'} onClick={() => { onToggle(node.id); onClose(); }}>
            {state === 'passed' ? 'I have not passed this' : 'I passed this'}
          </button>

          {targets && (
            <label className="move">Take it in
              <select value={term} onChange={event => onMove(event.target.value)}>
                {targets.map(target => <option key={target.name} value={target.name}>{target.name}{target.why ? ` (${lowerFirst(target.why)})` : ''}</option>)}
              </select>
            </label>
          )}
          {why && <p role="status" className="sheet-wrong"><b>{why}.</b> Pick another semester, or check with your advisor.</p>}

          {state === 'locked' && !targets && Math.max(node.standing, node.level) > credits && (
            <p>UH puts this later in the degree. It opens here at about {Math.max(node.standing, node.level)} credits.</p>
          )}

          {options.length > 1 && (
            <fieldset>
              <legend>Pick one</legend>
              <p className="fine">The number is the share of past students who got a D or an F, or dropped.</p>
              {options.map((codes, i) => (
                <label key={codes.join()}>
                  <input type="radio" name="option" checked={codes.join() === node.codes.join()} onChange={() => onChoice(node.id, i)} />
                  <span><b>{codes.join(' + ')}</b> {codes.map(code => courses[code]?.title).join(' + ')}</span>
                  <small>{percent(rateOf({ ...node, codes }, grades))}</small>
                </label>
              ))}
            </fieldset>
          )}

          {shown.map(code => (
            <section key={code}>
              {(shown.length > 1 || used) && <h3>{code} {courses[code]?.title ?? approved.find(([other]) => other === code)?.[1]}</h3>}
              <h4>How past students did</h4>
              <GradeSummary grades={grades[code]} />
              <h4>Who taught it</h4>
              <ProfessorsOf code={code} />
              <h4>Prerequisites</h4>
              <p>{courses[code]?.prerequisites
                || (!courses[code] ? 'See its own page below.' : courses[code].year === 'map' ? 'Not in the catalog data I have. Check it in the UH catalog.' : 'None listed.')}</p>
              {runsText(grades[code]) && <><h4>When it runs</h4><p>{runsText(grades[code])}</p></>}
              <p className="sheet-links">
                {(code in courses || approved.some(([other]) => other === code)) && <Link href={courseUrl(code)}>Everything about {code}</Link>}
                <a href={`https://cougargrades.io/c/${encodeURIComponent(code)}`}>Every section on CougarGrades</a>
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
              <p className="fine">The number is the share of past students who got a D or an F, or dropped. The lowest come first.</p>
              {approved.map(([code, title]) => (
                <label key={code}>
                  <input type="radio" name="core" checked={used === code} onChange={() => onUse(node.id, code)} />
                  <span><b>{code}</b> {title}</span>
                  <small>{percent(share(code))}</small>
                </label>
              ))}
              {used && <button type="button" className="button-quiet" onClick={() => onUse(node.id, null)}>Clear my pick</button>}
            </fieldset>
          )}
          {options.length === 0 && approved.length === 0 && (
            <section>
              <h4>{used ? `${used} is planned here` : 'Plan a course here'}</h4>
              <Combobox<CourseName> className="course-search" label="Find a course for this row" hideLabel placeholder={used ? 'Swap it for another' : 'Course code or name'}
                find={text => findCourses(names ?? [], text)} keyOf={([code]) => code} onFocus={onNames}
                empty={names ? 'No UH course matches that.' : 'Loading courses'} onPick={([code]) => onUse(node.id, code)}>
                {([code, title]) => <><b>{code}</b> {title}</>}
              </Combobox>
              {used && <button type="button" className="button-quiet" onClick={() => onUse(node.id, null)}>Take it out</button>}
              <p className="fine">UH leaves this row open. Your department or advisor has the list of courses that count.</p>
            </section>
          )}
        </div>
      )}
    </dialog>
  );
}

function ProfessorsOf({ code }: { code: string }) {
  const [found, setFound] = useState<{ code: string; list: Professor[] } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    loadJson<Record<string, Professor[]>>(`/professors/${code.split(' ')[0]}.json`)
      .then(all => { if (current) setFound({ code, list: all[code] ?? [] }); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [code]);
  if (found?.code === code) return <Professors key={code} list={found.list} />;
  return <p>{failed ? 'The list of professors could not load. Try opening this again.' : 'Loading'}</p>;
}
