'use client';
import { useState } from 'react';
import type { GradesByCourse } from '@/lib/grades';
import { findCourses, type CourseName } from '@/lib/majors';
import type { Minor } from '@/lib/minors';
import type { Ready, Slot } from '@/lib/slots';
import type { Courses } from '@/lib/types';
import { Combobox } from './Combobox';
import { CoursePicker } from './CoursePicker';

type Props = {
  title: string;
  slot?: Slot | null;
  courses: Courses;
  grades: GradesByCourse;
  names: CourseName[] | null;
  onNames: () => void;
  used?: string;
  passed: boolean;
  term?: string;
  offered?: Record<string, [classes: number, open: number]>;
  ready: (code: string) => Ready;
  /** The minor this row is for. UH's own page has the courses when the slot has none. */
  minor?: Minor;
  onMinor?: () => void;
  onUse: (code: string | null) => void;
};

/** Puts a course in a row UH leaves open: the ones that fit, or a search when its name does not say which */
export function FillRow({ title, slot, courses, grades, names, onNames, used, passed, term, offered, ready, minor, onMinor, onUse }: Props) {
  const [swapping, setSwapping] = useState(false);
  const [everything, setEverything] = useState(false);
  const pick = (code: string) => { setSwapping(false); setEverything(false); onUse(code); };

  if (used && !swapping) return (
    <section className="picked">
      <h3>{used} {courses[used]?.title}</h3>
      <p>
        <button type="button" className="button-quiet" onClick={() => setSwapping(true)}>Pick another</button>
        <button type="button" className="button-quiet" onClick={() => onUse(null)}>Take it out</button>
      </p>
    </section>
  );

  const search = (
    <Combobox<CourseName> className="row-search" label="Find any UH course" hideLabel placeholder="Course code or name"
      find={text => findCourses(names ?? [], text)} keyOf={([code]) => code} onFocus={onNames}
      empty={names ? 'No UH course matches that.' : 'Loading courses'} onPick={([code]) => pick(code)}>
      {([code, name]) => <><b>{code}</b> {name}</>}
    </Combobox>
  );
  const back = swapping && <button type="button" className="button-quiet" onClick={() => setSwapping(false)}>Keep {used}</button>;

  if (slot === undefined) return <p>Loading the classes that fit here</p>;
  if (slot && slot.codes.length > 0) return (
    <>
      {back}
      <CoursePicker slot={slot} courses={courses} grades={grades} used={used} passed={passed} term={term} offered={offered} ready={ready} onPick={pick} />
      {!slot.wide && (
        <section>
          {everything ? <><h4>Any UH course</h4>{search}</>
            : <button type="button" className="link" onClick={() => setEverything(true)}>My advisor approved something else</button>}
        </section>
      )}
    </>
  );
  return (
    <section>
      {back}
      <h4>Pick a class</h4>
      {onMinor ? (
        <>
          <p>This row is for your minor. Pick one, and this shows only the classes that count for it.</p>
          <button type="button" className="button" onClick={onMinor}>Pick a minor</button>
          <p className="fine">Or find a course yourself.</p>
        </>
      ) : minor ? <p>I don&apos;t have the classes for the {minor.name} minor yet. Copy them from <a href={minor.url} target="_blank" rel="noreferrer">UH&apos;s page</a> into your checklist, or find the one you want here.</p>
        : <p className="fine">UH&apos;s map only says &ldquo;{title}&rdquo;, so I can&apos;t tell which classes count. Ask your advisor for the list, then find the class here.</p>}
      {search}
    </section>
  );
}
