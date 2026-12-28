'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { struggled, type GradesByCourse } from '@/lib/grades';
import { findMajors } from '@/lib/majors';
import { fullName, plural } from '@/lib/names';
import { canAdd, closestSeconds, secondState } from '@/lib/second';
import type { Courses, Degree } from '@/lib/types';

type Props = {
  degree: Degree;
  second: string | null;
  degrees: Degree[] | null;
  onLoad: () => void;
  codes: string[];
  /** Names of the open rows in the first major */
  waiting: string[];
  courses: Courses;
  grades: GradesByCourse;
  onPick: (id: string | null) => void;
  onAdd: (codes: string[]) => void;
};

const SHOWN = 6;
const DOUBLE = 'https://publications.uh.edu/content.php?catoid=63&navoid=24414';

export function SecondMajor(props: Props) {
  const [open, setOpen] = useState(false);
  const chosen = props.degrees?.find(degree => degree.id === props.second);
  if (chosen) return <Chosen key={chosen.id} {...props} chosen={chosen} />;
  if (props.second && !props.degrees) return <p>Loading your second major</p>;
  return (
    <>
      <h3>Second major or degree</h3>
      {!open ? (
        <>
          <p>See which courses a second major adds, and how many you already have covered.</p>
          <button type="button" className="button-quiet" onClick={() => { props.onLoad(); setOpen(true); }}>Find a second major</button>
        </>
      ) : props.degrees ? <Search {...props} degrees={props.degrees} /> : <p>Loading majors</p>}
    </>
  );
}

function Search({ degree, degrees, codes, waiting, courses, onPick }: Props & { degrees: Degree[] }) {
  const [text, setText] = useState('');
  const ranked = closestSeconds(canAdd(degrees, degree), codes, courses, waiting);
  const wanted = new Set(findMajors(ranked.map(row => row.degree), text).map(one => one.id));
  const found = (text.trim() ? ranked.filter(row => wanted.has(row.degree.id)) : ranked).slice(0, text.trim() ? 20 : SHOWN);
  return (
    <>
      <p>{text.trim() ? 'The number is what you would still have to add to your plan.' : 'These add the fewest courses, going by what you have passed and planned.'}</p>
      <label className="field minor-search">Find a major <input type="search" value={text} placeholder="Mathematics" onChange={event => setText(event.target.value)} /></label>
      <ul className="minor-list">
        {found.map(({ degree: one, left, total }) => (
          <motion.li key={one.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .25 }}>
            <button type="button" onClick={() => onPick(one.id)}>
              <b>{fullName(one)}</b>
              <span className="bar"><i style={{ scale: `${total === 0 ? 1 : (total - left) / total} 1` }} /></span>
              <small>{plural(left, 'credit')} more</small>
            </button>
          </motion.li>
        ))}
      </ul>
      {found.length === 0 && <p>No other UH major matches that.</p>}
    </>
  );
}

function Chosen({ degree, chosen, codes, waiting, courses, grades, onPick, onAdd }: Props & { chosen: Degree }) {
  const { total, left, covered, required, choose, open } = secondState(chosen, codes, courses, waiting);
  const taken = new Set(codes);
  const share = (code: string) => grades[code]?.counts ? `, ${Math.round(struggled(grades[code].counts!) * 100)}% struggled` : '';
  const needed = [...new Set(required.flatMap(node => node.codes))].filter(code => !taken.has(code));
  // studios and ensembles count each time they are taken, and the plan holds a course once
  const again = required.filter(node => node.codes.every(code => taken.has(code)));
  const creditsOf = (nodes: { credits: number }[]) => nodes.reduce((sum, node) => sum + node.credits, 0);
  return (
    <>
      <div className="minor-head">
        <h3>{chosen.major}, {chosen.degree}</h3>
        <button type="button" className="link" onClick={() => onPick(null)}>Remove</button>
      </div>
      <p>The major itself is {total} credits. Your plan covers {total - left}, so <b>{left === 0 ? 'you have all of it' : `${left} are left to add`}</b>.</p>
      {needed.length > 0 && <button type="button" className="button" onClick={() => onAdd(needed)}>Put the {plural(needed.length, 'required course')} in my plan</button>}
      <ol className="rules">
        {covered.length > 0 && (
          <li data-done>
            <details className="fold-out"><summary>Already in your plan, {plural(creditsOf(covered.map(({ node }) => node)), 'credit')}</summary>
              <ul>{covered.map(({ node, codes: filled }) => <li key={node.id} data-passed>{filled.length === 0 ? <>{node.title} <small>a row your first major has too</small></> : <><b>{filled.join(' + ')}</b> {filled.map(code => courses[code]?.title).join(' + ')}</>}</li>)}</ul>
            </details>
          </li>
        )}
        {needed.length > 0 && <li><p><b>Required</b> {plural(creditsOf(required) - creditsOf(again), 'credit')}</p><ul>{needed.map(code => <li key={code}><b>{code}</b> {courses[code]?.title}</li>)}</ul></li>}
        {again.length > 0 && <li><p><b>Taken more than once</b> {plural(creditsOf(again), 'credit')}</p><p className="fine">{[...new Set(again.flatMap(node => node.codes))].join(', ')} is on UH&apos;s map several times. Your plan holds it once, so ask how often you need it.</p></li>}
        {choose.map(node => (
          <li key={node.id}>
            <p><b>Pick one</b> {plural(node.credits, 'credit')}</p>
            <select value="" aria-label={`Pick one of ${node.item.options!.length} courses`} onChange={event => onAdd(node.item.options![Number(event.target.value)].filter(code => !taken.has(code)))}>
              <option value="" disabled>Pick a course</option>
              {node.item.options!.map((option, i) => <option key={option.join()} value={i}>{option.join(' + ')} {option.map(code => courses[code]?.title).join(' + ')}{option.length === 1 ? share(option[0]) : ''}</option>)}
            </select>
          </li>
        ))}
        {open.map(({ title, rows, codes: list }) => (
          <li key={title}>
            <p><b>{title}</b> {plural(creditsOf(rows), 'credit')}</p>
            {list ? (
              <select value="" aria-label={`Pick a course for ${title}`} onChange={event => onAdd([event.target.value])}>
                <option value="" disabled>Pick a course</option>
                {list.filter(code => !taken.has(code)).map(code => <option key={code} value={code}>{code} {courses[code]?.title}{share(code)}</option>)}
              </select>
            ) : <p className="fine">UH&apos;s map only says this, so ask the department which courses count.</p>}
          </li>
        ))}
      </ol>
      <p className="fine">From <a href={chosen.source}>UH&apos;s {chosen.year} plan</a> for {chosen.major}, without the core and free electives your first major already has.</p>
      <p className="fine"><b>One degree with two majors, or two degrees?</b> Two degrees usually take 30 credits past the longer one, so about {Math.max(degree.credits, chosen.credits) + 30} in total.
        {degree.degree !== chosen.degree && ` A ${degree.degree} and a ${chosen.degree} together usually means two degrees.`} UH has <a href={DOUBLE}>the rules in its catalog</a>. Ask both departments before you count on it.</p>
    </>
  );
}
