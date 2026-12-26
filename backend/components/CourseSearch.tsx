'use client';
import { useRouter } from 'next/navigation';
import { findCourses, type CourseName } from '@/lib/majors';
import { courseUrl } from '@/lib/names';
import { Combobox } from './Combobox';
import { useJson } from './useJson';

export function CourseSearch({ hideLabel }: { hideLabel?: boolean }) {
  const router = useRouter();
  const [names, load] = useJson<CourseName[]>('/data/search.json');
  return (
    <Combobox<CourseName> className="course-search" label="Look up a course" hideLabel={hideLabel} placeholder="COSC 1336 or organic chemistry"
      find={text => findCourses(names ?? [], text, 10)} keyOf={([code]) => code} onFocus={load}
      empty={names ? 'No UH course matches that.' : 'Loading courses'} onPick={([code]) => router.push(courseUrl(code))}>
      {([code, title]) => <><b>{code}</b> {title}</>}
    </Combobox>
  );
}
