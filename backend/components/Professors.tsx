'use client';
import { useState } from 'react';
import { struggled, sum, type Professor } from '@/lib/grades';

const SHOWN = 6;
const SORTS = {
  'taught recently': null,
  'highest average': (a: Professor, b: Professor) => b.gpa - a.gpa,
  'fewest struggled': (a: Professor, b: Professor) => struggled(a.counts) - struggled(b.counts),
  'most students': (a: Professor, b: Professor) => sum(b.counts) - sum(a.counts)
};
type Sort = keyof typeof SORTS;

const reviews = (name: string) => `https://www.ratemyprofessors.com/search/professors/1109?q=${encodeURIComponent(name)}`;

/** Who taught a course, side by side. The list arrives with the most recent first. */
export function Professors({ list }: { list: Professor[] }) {
  const [sort, setSort] = useState<Sort>('taught recently');
  const [all, setAll] = useState(false);
  if (list.length === 0) return <p>No professor has 20 or more grades on record here since Fall 2021.</p>;
  const sorted = SORTS[sort] ? list.toSorted(SORTS[sort]) : list;
  return (
    <div className="professors">
      {list.length > 1 && (
        <label className="professors-sort">Sort by{' '}
          <select value={sort} onChange={event => setSort(event.target.value as Sort)}>
            {Object.keys(SORTS).map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
      )}
      <table>
        <thead><tr><th scope="col">Professor</th><th scope="col">Average GPA</th><th scope="col">D, F or dropped</th></tr></thead>
        <tbody>
          {(all ? sorted : sorted.slice(0, SHOWN)).map(({ name, last, gpa, counts }) => (
            <tr key={name}>
              <th scope="row">
                {name}
                <small>Last in {last}, {sum(counts).toLocaleString('en-US')} students. <a href={reviews(name)} target="_blank" rel="noreferrer">Find reviews<span className="sr-only"> of {name} on Rate My Professors</span></a></small>
              </th>
              <td>{gpa.toFixed(2)}</td>
              <td>{Math.round(struggled(counts) * 100)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!all && list.length > SHOWN && <button type="button" className="button-quiet" onClick={() => setAll(true)}>Show all {list.length}</button>}
      <p className="fine">Past terms only, so check who teaches it next. Grades also depend on who signs up. Reviews open on Rate My Professors.</p>
    </div>
  );
}
