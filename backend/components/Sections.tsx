'use client';
import { useState } from 'react';
import { bundlesOf, datesText, hasTime, howText, kindText, overlap, pastOf, seatsUrl, timeText, type Bundle, type ClassInfo } from '@/lib/classes';
import type { Professor } from '@/lib/grades';
import { plural } from '@/lib/names';

const SHOWN = 4;

type Props = {
  code: string;
  classes: ClassInfo[];
  professors?: Professor[];
  picked?: string[];
  /** The classes picked for other courses, to say what a class runs into */
  others: Record<string, Bundle>;
  /** Class numbers to sign up for, or null to take the class out */
  onPick: (bundle: Bundle | null) => void;
};

/** Every class of one course in a semester, with how each professor's students did before */
export function Sections({ code, classes, professors, picked = [], others, onPick }: Props) {
  const [all, setAll] = useState(false);
  const bundles = bundlesOf(classes);
  const clash = (info: ClassInfo) => Object.entries(others).filter(([other, bundle]) => other !== code && bundle.some(one => overlap(one, info))).map(([other]) => other);
  const chosen = bundles.find(bundle => bundle.map(one => one.n).join() === picked.join());
  const firsts = [...new Map(bundles.map(bundle => [bundle[0].n, bundle[0]])).values()]
    .sort((a, b) => Number(b.open > 0) - Number(a.open > 0) || (pastOf(professors, b.who)?.gpa ?? 0) - (pastOf(professors, a.who)?.gpa ?? 0) || b.open - a.open);
  const shown = all ? firsts : firsts.filter((one, i) => i < SHOWN || one.n === chosen?.[0].n);
  /** The lab that goes with a lecture: one with seats and no overlap if there is one */
  const pick = (first: ClassInfo) => {
    const ways = bundles.filter(bundle => bundle[0].n === first.n);
    onPick(ways.find(bundle => bundle.every(one => one.open > 0 && clash(one).length === 0)) ?? ways[0]);
  };
  const row = (info: ClassInfo, on: boolean, onClick: () => void) => (
    <li key={info.n}>
      <button type="button" aria-pressed={on} onClick={onClick}>
        <SectionFacts info={info} professors={professors} beside={clash(info)} />
      </button>
    </li>
  );

  const kinds = chosen?.slice(1).map((mine, i) => ({
    mine, i: i + 1,
    ways: [...new Map(bundles.filter(bundle => bundle.every((one, k) => k === i + 1 || one.n === chosen[k].n)).map(bundle => [bundle[i + 1].n, bundle])).values()]
  })) ?? [];
  return (
    <div className="sections">
      <ul className="section-list">{shown.map(info => row(info, info.n === chosen?.[0].n, () => info.n === chosen?.[0].n ? onPick(null) : pick(info)))}</ul>
      {firsts.length > shown.length && <button type="button" className="button-quiet" onClick={() => setAll(true)}>Show all {firsts.length}</button>}
      {kinds.map(({ mine, i, ways }) => (
        <div key={mine.kind}>
          <h5>{kindText(mine.kind)} for this class</h5>
          <ul className="section-list">{ways.map(bundle => row(bundle[i], bundle[i].n === mine.n, () => onPick(bundle)))}</ul>
        </div>
      ))}
    </div>
  );
}

/** What a student wants to know about one class */
function SectionFacts({ info, professors, beside = [], children }: { info: ClassInfo; professors?: Professor[]; beside?: string[]; children?: React.ReactNode }) {
  const past = pastOf(professors, info.who);
  return (
    <>
      <span className="section-who"><b>{info.who ?? 'Professor not posted'}</b>
        {past ? <span>{past.gpa.toFixed(2)} average, {Math.round(past.rate * 100)}% D, F or dropped</span> : info.who && <span>No past grades in this course</span>}
      </span>
      {hasTime(info) && <span className="section-when">{timeText(info)}</span>}
      <span className="section-facts">
        {children}
        <span>{howText(info)}</span>
        {info.topic && <span>{info.topic}</span>}
        {info.where && <span>{info.where}</span>}
        {info.campus && <span>{info.campus} campus</span>}
        {info.dates && <span>Runs {datesText(info.dates)}</span>}
        <span data-full={info.open === 0 || undefined}>{info.open === 0 ? 'No seats open' : `${info.open} of ${plural(info.seats, 'seat')} open`}</span>
        {beside.length > 0 && <span className="picker-needs">Same time as {beside.join(' and ')}</span>}
      </span>
    </>
  );
}

/** Every class of a course in one semester, to read on the page of the course */
export function ClassesOffered({ code, term, checked, classes, professors }: { code: string; term: string; checked: string; classes: ClassInfo[]; professors?: Professor[] }) {
  const [all, setAll] = useState(false);
  const sorted = classes.toSorted((a, b) => Number(b.open > 0) - Number(a.open > 0) || Number(a.kind === 'LAB') - Number(b.kind === 'LAB') || (pastOf(professors, b.who)?.gpa ?? 0) - (pastOf(professors, a.who)?.gpa ?? 0));
  const shown = all ? sorted : sorted.slice(0, 6);
  return (
    <div className="sections">
      <h3>{term}</h3>
      <p className="fine">{plural(classes.length, 'class')}, {classes.filter(one => one.open > 0).length} with open seats on {new Date(`${checked}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. <a href={seatsUrl(code, term, classes[0].session)} target="_blank" rel="noreferrer">Seats right now</a></p>
      <ul className="section-list">
        {shown.map(info => <li key={info.n}><div><SectionFacts info={info} professors={professors}><span>{kindText(info.kind)} {info.n}</span></SectionFacts></div></li>)}
      </ul>
      {sorted.length > shown.length && <button type="button" className="button-quiet" onClick={() => setAll(true)}>Show all {sorted.length}</button>}
    </div>
  );
}
