'use client';
import { useState } from 'react';
import { readList, type Minor, type OwnList } from '@/lib/minors';
import { findCourses, type CourseName } from '@/lib/majors';
import type { Courses } from '@/lib/types';
import { Combobox } from './Combobox';

type Props = { minor: Minor; list?: OwnList; courses: Courses; onSave: (list: OwnList) => void; onCancel?: () => void };

/** For a minor that is only in UH's catalog: the student copies the page, and this finds the courses in it */
export function OwnListForm({ minor, list, courses, onSave, onCancel }: Props) {
  const [codes, setCodes] = useState(list?.codes ?? []);
  const [hours, setHours] = useState(list ? String(list.hours) : '');
  const [failed, setFailed] = useState(false);
  const names = Object.entries(courses).map(([code, { title }]): CourseName => [code, title]);
  const enough = Number(hours) >= 3 && Number(hours) <= 60;

  function read(text: string) {
    const found = readList(text, { has: code => code in courses });
    setFailed(text.trim() !== '' && found.codes.length === 0);
    if (found.codes.length === 0) return;
    setCodes([...new Set([...codes, ...found.codes])].slice(0, 80));
    if (found.hours && !hours) setHours(String(found.hours));
  }

  return (
    <div className="own-list">
      <p>UH keeps the courses for this one in its catalog, which I can&apos;t copy for you. It takes a minute to bring them over:</p>
      <ol>
        <li><a href={minor.url} target="_blank" rel="noreferrer">Open UH&apos;s page</a> and copy all of it.</li>
        <li>Paste it here. I only keep the course codes, in this browser.
          <textarea rows={3} value="" aria-label={`Paste UH's page for the ${minor.name} minor`} placeholder="Paste the page here" onChange={event => read(event.target.value)} />
          {failed && <p role="alert">I found no UH course codes in that. Copy the part of the page with the courses.</p>}
        </li>
      </ol>
      {codes.length > 0 && (
        <>
          <p role="status"><b>{codes.length} {codes.length === 1 ? 'course' : 'courses'} found.</b> Tap one to take it off the list.</p>
          <ul className="own-codes">
            {codes.map(code => <li key={code}><button type="button" aria-label={`Take ${code} off the list`} title={courses[code]?.title} onClick={() => setCodes(codes.filter(other => other !== code))}>{code}</button></li>)}
          </ul>
        </>
      )}
      <Combobox<CourseName> className="row-search" label="Or add a course by name" placeholder="Course code or name" find={text => findCourses(names, text)} keyOf={([code]) => code}
        empty="No UH course matches that." onPick={([code]) => setCodes([...new Set([...codes, code])])}>
        {([code, name]) => <><b>{code}</b> {name}</>}
      </Combobox>
      <label className="own-hours">Credits the minor takes <input type="number" inputMode="numeric" min={3} max={60} value={hours} onChange={event => setHours(event.target.value)} /></label>
      <p className="own-actions">
        <button type="button" className="button" disabled={codes.length === 0 || !enough} onClick={() => onSave({ hours: Number(hours), codes })}>Use this list</button>
        {onCancel && <button type="button" className="button-quiet" onClick={onCancel}>Cancel</button>}
      </p>
    </div>
  );
}
