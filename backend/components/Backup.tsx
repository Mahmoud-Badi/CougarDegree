'use client';
import { useState } from 'react';
import { makeBackup, readBackup, restore } from '@/lib/backup';
import type { Major } from '@/lib/majors';
import { loadJson } from './useJson';

/** Saves everything as a file */
export function SaveCopy() {
  const [note, setNote] = useState('');
  function save() {
    try {
      const file = new Blob([JSON.stringify(makeBackup(localStorage, new Date()))], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = `cougardegree-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      setNote('Saved to your downloads. It can have your grades in it, so keep it to yourself.');
    } catch { setNote('This browser would not save the file. Try another one.'); }
  }
  return <><button type="button" className="button-quiet" onClick={save}>Save a copy</button><span role="status">{note}</span></>;
}

/** Opens a saved file, on this device or another one */
export function OpenCopy() {
  const [note, setNote] = useState('');
  async function open(file: File | undefined) {
    if (!file) return;
    const majors = await loadJson<Major[]>('/majors.json').catch(() => null);
    if (!majors) return setNote('Could not load the list of majors. Check your connection and try again.');
    const copy = file.size < 2_000_000 ? readBackup(await file.text(), new Set(majors.map(m => m.id))) : null;
    if (!copy) return setNote('That is not a copy saved from this site. It ends in .json and starts with "cougardegree".');
    const kept = makeBackup(localStorage, new Date());
    if ((kept.record || Object.keys(kept.plans).length > 0) && !confirm('This replaces the grades and plans saved in this browser. Continue?')) return;
    try {
      restore(localStorage, copy);
      location.assign(copy.last ? `/major/${copy.last}${copy.record ? '?view=grades' : ''}` : '/my-grades');
    } catch { setNote('This browser does not let sites save anything, so the copy cannot be opened here.'); }
  }
  return (
    <span className="open-copy">
      <label className="text-button">Open a saved copy
        <input type="file" accept=".json,application/json" onChange={event => { void open(event.target.files?.[0]); event.target.value = ''; }} /></label>
      {note && <span role="alert">{note}</span>}
    </span>
  );
}
