'use client';
import { useEffect, useState } from 'react';
import type { ClassFile, TermClasses } from '@/lib/classes';
import type { Professor } from '@/lib/grades';
import { loadJson } from './useJson';

export type Listed = { classes: TermClasses['courses']; professors: Record<string, Professor[]>; checked: string; dates: [string, string] };

/** The classes of a semester and who taught those courses before, for the subjects of some courses. Null while loading. */
export function useSubjects(codes: string[], term: string | undefined): { listed: Listed | null; failed: boolean } {
  const subjects = [...new Set(codes.map(code => code.split(' ')[0]))].sort().join();
  const key = `${term}|${subjects}`;
  const [found, setFound] = useState<{ key: string; listed: Listed | null } | null>(null);
  useEffect(() => {
    if (!term || !subjects) return;
    let current = true;
    const all = subjects.split(',');
    // a subject can be missing from either list, and then there is nothing to show for it
    const load = <T,>(folder: string) => Promise.all(all.map(subject => loadJson<T>(`/${folder}/${subject}.json`).catch(() => null)));
    Promise.all([loadJson('/classes/offered.json'), load<ClassFile>('classes'), load<Record<string, Professor[]>>('professors')]).then(([, files, people]) => {
      const lists = files.flatMap(file => file?.terms[term] ?? []);
      if (current) setFound({ key, listed: {
        classes: Object.assign({}, ...lists.map(list => list.courses)), professors: Object.assign({}, ...people),
        checked: files.find(Boolean)?.checked ?? '', dates: lists[0]?.dates ?? ['', '']
      } });
    }, () => { if (current) setFound({ key, listed: null }); });
    return () => { current = false; };
  }, [key, term, subjects]);
  const ready = found?.key === key ? found : null;
  return { listed: ready?.listed ?? null, failed: ready !== null && ready.listed === null };
}
