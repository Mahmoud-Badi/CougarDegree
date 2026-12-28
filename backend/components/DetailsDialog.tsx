'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { DegreeMap } from '@/lib/degreeMap';
import { rateOf, type GradesByCourse, type Professor, type Taught } from '@/lib/grades';
import type { CourseName } from '@/lib/majors';
import type { Minor } from '@/lib/minors';
import { courseUrl, lowerFirst, plural, rowLabel } from '@/lib/names';
import { habitOf, type Ready, type Slot } from '@/lib/slots';
import type { Courses } from '@/lib/types';
import type { RowState } from './CourseBoard';
import { pickedIn } from '@/lib/classes';
import { FillRow } from './FillRow';
import { GradeSummary, runsText } from './GradeSummary';
import { Professors } from './Professors';
import { Sections } from './Sections';
import { loadJson } from './useJson';
import { useSubjects } from './useSubjects';

type Week = {
  term: string;
  offered: Record<string, [classes: number, open: number]>;
  /** Every course planned in that semester, to find overlaps */
  codes: string[];
  saved: Record<string, string[]>;
  onSave: (saved: Record<string, string[]>) => void;
};

type Props = {
  id: string | null;
  /** Every course, to fill an open row with */
  names: CourseName[] | null;
  onNames: () => void;
  map: DegreeMap;
  courses: Courses;
  grades: GradesByCourse;
  /** The semester it is planned in, what is wrong with that, and where else it can go */
  term?: string;
  why?: string;
  targets?: { name: string; why?: string }[];
  onMove: (term: string) => void;
  state?: RowState;
  choice?: number;
  used?: string;
  /** The courses that fit an open row. Null when its name does not say, undefined while the courses load. */
  slot?: Slot | null;
  /** Whether the plan has what a course needs by then */
  ready: (code: string) => Ready;
  /** On a row for a minor: the one that was picked, or a way to pick one */
  minor?: Minor;
  onMinor?: () => void;
  /** On a row that can hold the capstone, while none is picked */
  onCapstone?: () => void;
  /** The professor picked for each course */
  profs: Record<string, string>;
  onProfessor: (code: string, name: string | null) => void;
  /** The semester this row is in, when UH has a class list for it */
  week?: Week;
  onWeek: () => void;
  /** Credits passed so far */
  credits: number;
  onChoice: (id: string, choice: number) => void;
  onUse: (id: string, code: string | null) => void;
  onToggle: (id: string) => void;
  onClose: () => void;
};

export function DetailsDialog({ id, names, onNames, map, courses, grades, term, why, targets, onMove, state, choice, used, slot, ready, minor, onMinor, onCapstone, profs, onProfessor, week, onWeek, credits, onChoice, onUse, onToggle, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (id) dialog.current?.showModal();
    else dialog.current?.close();
  }, [id]);

  const node = id ? map.byId.get(id) : undefined;
  const opens = node ? map.opens.get(node.id)!.map(other => map.byId.get(other)!) : [];
  const options = node?.item.options ?? [];
  const percent = (rate: number | null) => rate === null ? '' : `${Math.round(rate * 100)}%`;
  const shown = used ? [used] : node?.codes ?? [];

  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="sheet-title"
      onClose={() => { if (!dialog.current?.open) onClose(); }} // the event comes late, when the next course may be open already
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

          <button type="button" className={state === 'passed' || shown.length === 0 ? 'button-quiet' : 'button'} onClick={() => { onToggle(node.id); onClose(); }}>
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

          {onCapstone && !used && (
            <section>
              <p><b>This row is for your capstone.</b> A minor, a second major or two senior courses can be it. If yours fits somewhere else, use the row for any elective.</p>
              <button type="button" className="button" onClick={onCapstone}>Pick my capstone</button>
            </section>
          )}

          {options.length === 0 && (
            <FillRow key={node.id} title={node.title} slot={slot} courses={courses} grades={grades} names={names} onNames={onNames} used={used} passed={state === 'passed'} term={term} offered={week?.offered}
              ready={ready} minor={minor} onMinor={onMinor} onUse={code => { onUse(node.id, code); dialog.current?.scrollTo({ top: 0 }); }} />
          )}

          {shown.map(code => (
            <section key={code}>
              {shown.length > 1 && <h3>{code} {courses[code]?.title}</h3>}
              <h4>How past students did</h4>
              <GradeSummary grades={grades[code]} />
              {week && <><h4>Classes in {week.term}</h4><ClassesOf code={code} week={week} onWeek={onWeek} /></>}
              <h4>Who taught it</h4>
              <ProfessorsOf code={code} course={grades[code]} term={term} picked={profs[code]} onPick={state === 'passed' ? undefined : name => onProfessor(code, name)} />
              <h4>Prerequisites</h4>
              <p>{courses[code]?.prerequisites
                || (!courses[code] ? 'See its own page below.' : courses[code].year === 'map' ? 'Not in the catalog data I have. Check it in the UH catalog.' : 'None listed.')}</p>
              {runsText(grades[code]) && <><h4>When it runs</h4><p>{runsText(grades[code])}</p></>}
              <p className="sheet-links">
                {code in courses && <Link href={courseUrl(code)}>Everything about {code}</Link>}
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
        </div>
      )}
    </dialog>
  );
}

/** The classes UH lists for a course in its semester. Picking one puts it on the week. */
function ClassesOf({ code, week: { term, offered, codes, saved, onSave }, onWeek }: { code: string; week: Week; onWeek: () => void }) {
  const { listed, failed } = useSubjects(codes, term);
  if (!(code in offered)) return <p>UH lists no {code} class for {term}. Take it in another semester, or check with your advisor.</p>;
  if (!listed) return <p>{failed ? 'The class list could not load. Try opening this again.' : 'Loading'}</p>;
  const picks = pickedIn(saved, term, codes, listed.classes);
  return (
    <>
      <Sections code={code} classes={listed.classes[code]} professors={listed.professors[code]} picked={picks[code]?.map(one => one.n)} others={picks} onPick={bundle => {
        const { [code]: _, ...rest } = saved;
        onSave(bundle ? { ...rest, [code]: [term, ...bundle.map(one => one.n)] } : rest);
      }} />
      {picks[code] && <p><button type="button" className="link" onClick={onWeek}>See it on my week</button></p>}
    </>
  );
}

type Teachers = { code: string; list: Professor[]; taught?: Taught };

function ProfessorsOf({ code, course, term, picked, onPick }: { code: string; course?: GradesByCourse[string]; term?: string; picked?: string; onPick?: (name: string | null) => void }) {
  const [found, setFound] = useState<Teachers | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    const file = `${code.split(' ')[0]}.json`;
    // who taught it when is only an extra, so the list shows without it
    Promise.all([loadJson<Record<string, Professor[]>>(`/professors/${file}`), loadJson<Record<string, Taught>>(`/taught/${file}`).catch(() => null)])
      .then(([all, taught]) => { if (current) setFound({ code, list: all[code] ?? [], taught: taught?.[code] }); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [code]);
  if (found?.code !== code) return <p>{failed ? 'The list of professors could not load. Try opening this again.' : 'Loading'}</p>;
  const season = term?.split(' ')[0];
  return <Professors key={code} list={found.list} course={course} picked={picked} onPick={onPick} habit={season ? name => habitOf(name, found.taught, season) : undefined} />;
}
