'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { findCourses, findMajors, type CourseName, type Major } from '@/lib/majors';
import { courseUrl } from '@/lib/names';
import { Combobox } from './Combobox';
import { Icon } from './Icon';
import { useJson } from './useJson';

type Hit = { url: string; name: string; note: string; kind: 'Major' | 'Course' | 'Page' };
const PAGES: Hit[] = [
  { url: '/my-grades', name: 'My grades', note: 'Add a transcript', kind: 'Page' },
  { url: '/ask', name: 'Ask the catalog', note: 'Questions in your own words', kind: 'Page' },
  { url: '/report', name: 'Report a mistake', note: 'No account needed', kind: 'Page' },
  { url: '/#majors', name: 'All majors', note: 'Every degree map', kind: 'Page' }
];

/** Jump to any major or course from anywhere, with Command K or Control K */
export function SearchPalette() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [majors, loadMajors] = useJson<Major[]>('/majors.json');
  const [names, loadNames] = useJson<CourseName[]>('/data/search.json');

  const show = () => {
    loadMajors();
    loadNames();
    setOpen(true);
    dialog.current?.showModal();
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else show();
    };
    addEventListener('keydown', listen);
    return () => removeEventListener('keydown', listen);
  });

  const find = (text: string): Hit[] => {
    if (!text.trim()) return PAGES;
    const found = findMajors(majors ?? [], text).slice(0, 5).map((m): Hit => ({ url: `/major/${m.id}`, name: m.major, note: [m.degree, m.track].filter(Boolean).join(', '), kind: 'Major' }));
    const courses = findCourses(names ?? [], text, 6).map(([code, title]): Hit => ({ url: courseUrl(code), name: code, note: title, kind: 'Course' }));
    // "COSC 13" is a course, "computer" is a major
    return /\d/.test(text) ? [...courses, ...found] : [...found, ...courses];
  };

  return (
    <>
      <button type="button" className="search-button" onClick={show}>
        <Icon name="search" /><span>Search majors and courses</span><kbd aria-hidden="true">⌘K</kbd>
      </button>
      <dialog ref={dialog} className="palette" aria-label="Search" onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        {open && (
          <Combobox<Hit> label="Search majors and courses" hideLabel autoFocus openOnFocus placeholder="Search majors and courses" find={find} keyOf={hit => hit.url}
            empty={majors && names ? 'Nothing at UH matches that.' : 'Loading'}
            onPick={hit => { dialog.current?.close(); router.push(hit.url); }}>
            {hit => <><span><b>{hit.name}</b> {hit.note}</span><small>{hit.kind}</small></>}
          </Combobox>
        )}
      </dialog>
    </>
  );
}
