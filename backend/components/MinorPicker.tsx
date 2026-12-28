'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { struggled, type GradesByCourse } from '@/lib/grades';
import { choicesFor, closestMinors, fillRules, findMinors, leftOf, passedOf, type Minor } from '@/lib/minors';
import { plural } from '@/lib/names';
import type { Courses, Degree } from '@/lib/types';

type Shared = { passed: string[]; planned: string[]; courses: Courses };

const SHOWN = 6;

export function MinorSearch({ minors, degree, passed, planned, courses, onPick }: Shared & { minors: Minor[]; degree: Degree; onPick: (id: string) => void }) {
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const closest = new Map(closestMinors(minors, degree, passed, planned, courses).map(({ minor, covered }) => [minor.id, covered]));
  const tracks = minors.filter(m => m.major === degree.major);
  const open = minors.filter(m => !m.major && m.name !== degree.major);
  const near = [...closest.keys()].map(id => open.find(m => m.id === id)!);
  const found = text.trim() ? findMinors([...tracks, ...open], text) : all ? open : [...tracks, ...near.slice(0, SHOWN)];
  return (
    <>
      <p>{text.trim() || all ? `UH has ${open.length} minors besides your own major. For the ones marked Paste, you copy the course list from UH's page.`
        : near.length > 0 ? 'These need the fewest extra courses, going by what you have passed and planned.' : 'UH has a minor for almost everything. Search for one.'}</p>
      <label className="field minor-search">Find a minor <input type="search" value={text} placeholder="Business" onChange={event => setText(event.target.value)} /></label>
      <ul className="minor-list">
        {found.map(m => (
          <motion.li key={m.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .25 }}>
            <button type="button" onClick={() => onPick(m.id)}>
              <b>{m.name}{m.major && ' track'}</b>
              {m.rules && <span className="bar"><i style={{ scale: `${(closest.get(m.id) ?? 0) / m.hours!} 1` }} /></span>}
              <small>{!m.rules ? 'Paste its list' : closest.has(m.id) ? `${closest.get(m.id)} of ${m.hours} credits fit` : `${m.hours} credits`}</small>
            </button>
          </motion.li>
        ))}
      </ul>
      {found.length === 0 && text.trim() && <p>No UH minor matches that.</p>}
      {!text.trim() && <button type="button" className="button-quiet" onClick={() => setAll(!all)}>{all ? 'Show the closest ones' : `See all ${open.length} minors`}</button>}
    </>
  );
}

type ChosenProps = Shared & {
  chosen: Minor;
  grades: GradesByCourse;
  onAdd: (codes: string[]) => void;
  /** Takes a planned course out of the plan. Missing when the degree itself asks for it. */
  onCourse: (code: string) => (() => void) | undefined;
  onRemove: () => void;
  /** Only for a list the student pasted */
  onEdit?: () => void;
};

export function ChosenMinor({ chosen, passed, planned, courses, grades, onAdd, onCourse, onRemove, onEdit }: ChosenProps) {
  const states = fillRules(chosen, passed, planned, courses);
  const left = leftOf(states);
  const done = passedOf(states);
  const taken = new Set([...passed, ...planned]);
  const share = (code: string) => grades[code]?.counts ? `, ${Math.round(struggled(grades[code].counts!) * 100)}% struggled` : '';
  // a part whose courses add up to exactly what is left has nothing to choose
  const required = states.flatMap(({ rule, left: open }) => {
    const choices = open > 0 ? choicesFor(rule, courses, taken) : [];
    return choices.reduce((sum, code) => sum + (courses[code]?.credits ?? 3), 0) === open ? choices : [];
  });
  // prerequisites of the planned courses that are nowhere in the plan
  const missing = Map.groupBy(states.flatMap(state => state.uses.filter(use => !use.passed)).flatMap(({ code }) => (courses[code]?.needs ?? [])
    .map(group => group.map(entry => entry.replace('~', '')))
    .filter(group => !group.some(other => taken.has(other)) && group.some(other => other in courses))
    .map(group => ({ code, group: group.filter(other => other in courses) }))), ({ group }) => group.join());

  // parts that are one set course read better as a single list
  const single = states.filter(({ rule }) => !rule.title && rule.from.length === 1);
  const parts = [
    ...(single.length > 0 ? [{ title: single.length > 1 ? 'Required courses' : 'Required course', group: single }] : []),
    ...states.filter(state => !single.includes(state)).map(state => ({ title: state.rule.title || 'Pick from this list', group: [state] }))
  ];

  return (
    <>
      <div className="minor-head">
        <h3>{chosen.name} {chosen.major ? 'track' : 'minor'}</h3>
        <button type="button" className="link" onClick={onRemove}>Remove</button>
        {onEdit && <button type="button" className="link" onClick={onEdit}>Change the list</button>}
      </div>
      <p>{done} of {chosen.hours} credits passed, {chosen.hours! - left - done} planned, <b>{left} still to pick</b>.</p>
      {required.length > 0 && <button type="button" className="button" onClick={() => onAdd(required)}>Put the {plural(required.length, 'required course')} in my plan</button>}
      <ol className="rules">
        {parts.map(({ title, group }, i) => {
          const credits = group.reduce((sum, { rule }) => sum + rule.credits, 0);
          const open = leftOf(group);
          const uses = group.flatMap(state => state.uses);
          const choices = group.flatMap(state => state.left > 0 ? choicesFor(state.rule, courses, taken) : []);
          return (
            <li key={i} data-done={open === 0 || undefined}>
              <p><b>{title}</b> {credits - open} of {credits} credits</p>
              {uses.length > 0 && (
                <ul>{uses.map(use => {
                  const remove = use.passed ? undefined : onCourse(use.code);
                  return <li key={use.code} data-passed={use.passed || undefined}><b>{use.code}</b> {courses[use.code]?.title} <small>{use.passed ? 'passed' : 'planned'}</small>
                    {remove && <button type="button" className="link" aria-label={`Take ${use.code} out of my plan`} onClick={remove}>Take out</button>}</li>;
                })}</ul>
              )}
              {choices.length > 0 && (
                <select value="" aria-label={`Pick a course for ${title}`} onChange={event => onAdd([event.target.value])}>
                  <option value="" disabled>Pick a course</option>
                  {choices.map(code => <option key={code} value={code}>{code} {courses[code]?.title ?? ''}{share(code)}</option>)}
                </select>
              )}
              {group.every(({ rule }) => rule.from.length === 0) && open > 0 && <p className="fine">The department approves these courses, so ask before you register.</p>}
            </li>
          );
        })}
      </ol>
      {[...missing].map(([key, found]) => ({ key, group: found[0].group, needing: [...new Set(found.map(({ code }) => code))] })).map(({ key, group, needing }) => (
        <p key={key} className="sheet-wrong"><b>{needing.join(' and ')} {needing.length > 1 ? 'need' : 'needs'} {group.slice(0, 4).join(' or ')} first.</b> It isn&apos;t in your plan yet.{' '}
          <button type="button" className="link" onClick={() => onAdd([group[0]])}>Add {group[0]}</button></p>
      ))}
      <p className="fine">
        {chosen.own ? <>From the list you copied off <a href={chosen.url}>UH&apos;s page</a>. Which of them are required is not in it, so check that there.</>
          : <>From <a href={chosen.url}>UH&apos;s page</a>, {chosen.year ? `for ${chosen.year}` : 'which has no date on it'}.</>}
        {chosen.gpa && ` It asks for a ${chosen.gpa.toFixed(2)} GPA.`}
        {chosen.advanced && ` At least ${chosen.advanced} credits have to be at the 3000 level or up.`}
        {chosen.note && ` ${chosen.note}`} Have the department confirm it before you count on it.
      </p>
    </>
  );
}
