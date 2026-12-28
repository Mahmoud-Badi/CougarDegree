'use client';
import { Fragment, useState } from 'react';
import { levelOf, oneIn, struggled, type GradesByCourse } from '@/lib/grades';
import { findCourses } from '@/lib/majors';
import { plural } from '@/lib/names';
import { notLately, offSeason, sortCourses, type Ready, type Slot, type Sort } from '@/lib/slots';
import type { Courses } from '@/lib/types';
import { Meter } from './Meter';

const SORTS: Record<Sort, string> = { easiest: 'fewest struggled', average: 'highest average', number: 'course number' };
const STEP = 10;

type Props = {
  slot: Slot;
  courses: Courses;
  grades: GradesByCourse;
  used?: string;
  /** The row is already passed, so what a course needs does not matter */
  passed: boolean;
  /** The semester it is planned in */
  term?: string;
  /** What UH offers that semester, once its class list is out */
  offered?: Record<string, [classes: number, open: number]>;
  /** Whether the plan has what a course needs by then */
  ready: (code: string) => Ready;
  onPick: (code: string) => void;
};

/** Only the courses that fit an open row, with how hard each was and whether the student can take it */
export function CoursePicker({ slot, courses, grades, used, passed, term, offered, ready, onPick }: Props) {
  const [sort, setSort] = useState<Sort>('easiest');
  const [text, setText] = useState('');
  const [shown, setShown] = useState(STEP);
  const sorted = sortCourses(slot.codes, sort, courses, grades, ready, { wide: slot.wide, term: passed ? undefined : term, offered: passed ? undefined : offered });
  const found = text.trim() ? new Set(findCourses(sorted.map(code => [code, courses[code].title]), text, Infinity).map(([code]) => code)) : null;
  const matching = found ? sorted.filter(code => found.has(code)) : sorted;
  const groups = { ready: term ? `You can take these by ${term}` : 'You can take these now', unknown: 'Read the prerequisites first', needs: 'These need another class first' };

  return (
    <section className="picker">
      <h4>{passed ? 'Which class was it?' : 'Pick a class'}</h4>
      <p className="fine">{slot.codes.length.toLocaleString('en-US')} {slot.about}, without the ones you have. {slot.wide ? 'Popular ones come first.' : slot.official ? '' : 'Your department has the final list, so check with your advisor.'}</p>
      <div className="picker-tools">
        <input type="search" value={text} placeholder="Course code or name" aria-label="Search these classes" onChange={event => { setText(event.target.value); setShown(STEP); }} />
        <label>Sort by{' '}
          <select value={sort} onChange={event => setSort(event.target.value as Sort)}>
            {(Object.keys(SORTS) as Sort[]).map(name => <option key={name} value={name}>{SORTS[name]}</option>)}
          </select>
        </label>
      </div>
      <ul className="picker-list">
        {matching.slice(0, shown).map((code, i) => {
          const past = grades[code];
          const rate = past?.counts ? struggled(past.counts) : null;
          const state = ready(code);
          const heading = !passed && sort !== 'number' && (i === 0 || ready(matching[i - 1]).state !== state.state) && groups[state.state];
          return (
            <Fragment key={code}>
              {heading && <li className="picker-group">{heading}</li>}
              <li>
                <button type="button" aria-pressed={used === code} onClick={() => onPick(code)}>
                  <span className="picker-name"><b>{code}</b> {courses[code].title}</span>
                  <span className="picker-facts">
                    {rate === null ? <span>Fewer than 20 grades on record</span>
                      : <span><Meter level={levelOf(rate)} /> {oneIn(rate)} struggled, {past.gpa!.toFixed(2)} average</span>}
                    {!passed && state.state === 'needs' && <span className="picker-needs">Needs {state.first.slice(0, 2).join(' and ')} first</span>}
                    {offered && !passed && (offered[code] ? <span>{plural(offered[code][0], 'class')} in {term}{offered[code][1] === 0 ? ', all full' : ''}</span> : <span className="picker-needs">Not offered in {term}</span>)}
                    {(!offered || passed) && notLately(past) && <span>Has not run since {past.last}</span>}
                    {(!offered || passed) && past?.only && (!passed && offSeason(past, term) ? <span className="picker-needs">Only runs in {past.only.toLowerCase()}, not in {term}</span> : <span>Only in {past.only.toLowerCase()}</span>)}
                  </span>
                </button>
              </li>
            </Fragment>
          );
        })}
      </ul>
      {matching.length === 0 && <p>None of these match that.</p>}
      {matching.length > shown && <button type="button" className="button-quiet" onClick={() => setShown(shown + 20)}>Show more ({(matching.length - shown).toLocaleString('en-US')} left)</button>}
    </section>
  );
}
