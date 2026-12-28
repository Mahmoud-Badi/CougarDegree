'use client';
import { useState } from 'react';
import { struggled, sum, type Grades, type Professor } from '@/lib/grades';
import { notesOn } from '@/lib/slots';
import { Icon } from './Icon';

const SHOWN = 5;
const SORTS = {
  'taught recently': null,
  'highest average': (a: Professor, b: Professor) => b.gpa - a.gpa,
  'fewest struggled': (a: Professor, b: Professor) => struggled(a.counts) - struggled(b.counts),
  'most students': (a: Professor, b: Professor) => sum(b.counts) - sum(a.counts)
};
type Sort = keyof typeof SORTS;

const reviews = (name: string) => `https://www.ratemyprofessors.com/search/professors/1109?q=${encodeURIComponent(name)}`;

type Props = {
  list: Professor[];
  /** The course as a whole, to compare each professor with */
  course?: Grades;
  /** Lets a student plan the course with one of them */
  picked?: string;
  onPick?: (name: string | null) => void;
  /** How often someone teaches it in the planned season */
  habit?: (name: string) => string | null;
};

/** Who taught a course, side by side. The list arrives with the most recent first. */
export function Professors({ list, course, picked, onPick, habit }: Props) {
  const [sort, setSort] = useState<Sort>('taught recently');
  const [all, setAll] = useState(false);
  if (list.length === 0) return <p>No professor has 20 or more grades on record here since Fall 2021.</p>;
  const sorted = SORTS[sort] ? list.toSorted(SORTS[sort]) : list;
  const shown = all ? sorted : sorted.filter((professor, i) => i < SHOWN || professor.name === picked);
  return (
    <div className="professors">
      {list.length > 1 && (
        <label className="professors-sort">Sort by{' '}
          <select value={sort} onChange={event => setSort(event.target.value as Sort)}>
            {Object.keys(SORTS).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
      )}
      <ul className="professors-list">
        {shown.map(professor => {
          const { name, last, gpa, counts } = professor;
          const often = habit?.(name);
          const notes = notesOn(professor, course);
          return (
            <li key={name} data-picked={name === picked || undefined}>
              <p className="professor-name"><b>{name}</b><small>{sum(counts).toLocaleString('en-US')} students, last in {last}</small>{often && <small>{often}</small>}</p>
              <dl>
                <div><dt>Average GPA</dt><dd>{gpa.toFixed(2)}</dd></div>
                <div><dt>D, F or dropped</dt><dd>{Math.round(struggled(counts) * 100)}%</dd></div>
              </dl>
              <ul className="professor-notes">
                {notes.map(note => (
                  <li key={note.text} data-good={note.good || undefined}><Icon name={note.good ? 'plus' : 'minus'} /><span className="sr-only">{note.good ? 'Good: ' : 'Watch out: '}</span>{note.text}</li>
                ))}
                {notes.length === 0 && list.length > 1 && <li data-plain>About the same as the course average</li>}
              </ul>
              <p className="professor-links">
                {onPick && <button type="button" className={name === picked ? 'button' : 'button-quiet'} aria-pressed={name === picked} onClick={() => onPick(name === picked ? null : name)}>{name === picked ? <><Icon name="check" /> In my plan</> : <>Add to my plan<span className="sr-only"> with {name}</span></>}</button>}
                <a href={reviews(name)} target="_blank" rel="noreferrer">Read reviews<span className="sr-only"> of {name} on Rate My Professors</span></a>
              </p>
            </li>
          );
        })}
      </ul>
      {!all && list.length > shown.length && <button type="button" className="button-quiet" onClick={() => setAll(true)}>Show all {list.length}</button>}
      <p className="fine">The notes come from UH&apos;s grade records, not from reviews. Reviews open on Rate My Professors. Grades also depend on who signs up, and next semester&apos;s schedule may have someone else.</p>
    </div>
  );
}
