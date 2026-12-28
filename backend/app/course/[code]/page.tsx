import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CourseMap } from '@/components/CourseMap';
import { GradeSummary, runsText } from '@/components/GradeSummary';
import { Professors } from '@/components/Professors';
import { ClassesOffered } from '@/components/Sections';
import { CourseSearch } from '@/components/CourseSearch';
import { CORE_AREAS, coursesNeeding, coursesOnMaps, majorsWith } from '@/lib/courseInfo';
import { classes, courses, grades, professors } from '@/lib/data';
import { codeFromUrl, courseUrl, fullName, plural } from '@/lib/names';

// Courses on a degree map are built ahead of time, the others when someone first opens them
export const generateStaticParams = () => coursesOnMaps.map(code => ({ code: courseUrl(code).split('/').at(-1)! }));

export async function generateMetadata({ params }: PageProps<'/course/[code]'>): Promise<Metadata> {
  const code = codeFromUrl((await params).code);
  const course = courses[code];
  if (!course) return { title: 'Course not found' };
  const title = `${code} ${course.title}: grades, professors and prerequisites at UH`;
  const description = `${code} at the University of Houston: ${plural(course.credits, 'credit')}, how past students did, who taught it, what you need before it and what it opens.`;
  return { title, description, alternates: { canonical: courseUrl(code) }, openGraph: { title, description } };
}

export default async function CoursePage({ params }: PageProps<'/course/[code]'>) {
  const code = codeFromUrl((await params).code);
  const course = courses[code];
  if (!course) notFound();

  const entry = (other: string, note?: string) => ({ code: other, title: courses[other]?.title ?? '', note });
  const needs = (course.needs ?? []).map(group => group.filter(x => courses[x.replace('~', '')])
    .map(x => entry(x.replace('~', ''), x.endsWith('~') ? 'same semester is fine' : undefined))).filter(group => group.length > 0);
  const opens = coursesNeeding(code).map(other => entry(other));
  const majors = majorsWith(code);
  const offered = Object.entries(classes.terms).flatMap(([term, list]) => list.courses[code] ? [{ term, list: list.courses[code] }] : []);

  return (
    <>
      <section className="course-head">
        {course.title !== code && <p>{code}</p>}
        <h1>{course.title}</h1>
        <p>{plural(course.credits, 'credit')}{course.core && `. Core: ${course.core.map(area => CORE_AREAS[area]).join(', ')}`}</p>
      </section>
      <CourseMap course={entry(code)} needs={needs} opens={opens} />
      <section className="course-classes">
        <h2>Classes coming up</h2>
        {offered.length === 0 && <p>Not on UH&apos;s class list for {Object.keys(classes.terms).join(' or ')}.</p>}
        <div>{offered.map(({ term, list }) => <ClassesOffered key={term} code={code} term={term} checked={classes.checked} classes={list} professors={professors[code]} />)}</div>
      </section>
      <section className="course-past">
        <div><h2>How past students did</h2><GradeSummary grades={grades[code]} /></div>
        <div><h2>Who taught it</h2><Professors list={professors[code] ?? []} course={grades[code]} /></div>
      </section>
      <section className="course-facts">
        <div>
          <h2>What UH says</h2>
          <dl>
            <dt>Prerequisites</dt><dd>{course.prerequisites ?? (course.year === 'map' ? 'I have no catalog text for this course yet.' : 'None listed.')}</dd>
            {course.corequisites && <><dt>Corequisites</dt><dd>{course.corequisites}</dd></>}
            {runsText(grades[code]) && <><dt>When it runs</dt><dd>{runsText(grades[code])}</dd></>}
            <dt>Source</dt><dd>{course.year === 'map' ? 'Named on a degree map or a minor, not in the catalog data' : `${course.year} undergraduate catalog`}</dd>
          </dl>
          <a href={`https://cougargrades.io/c/${encodeURIComponent(code)}`}>Every section on CougarGrades</a>
        </div>
        <div>
          <h2>{majors.length === 0 ? 'Not named on any degree map' : `On ${plural(majors.length, 'degree map')}`}</h2>
          {majors.length === 0
            ? <p>It can still count as an elective, a core course or part of a minor.</p>
            : <ul>{majors.map(d => <li key={d.id}><Link href={`/major/${d.id}`} prefetch={false}>{fullName(d)}</Link></li>)}</ul>}
        </div>
      </section>
      <section className="lookup small"><h2>Next course</h2><div><CourseSearch hideLabel /></div></section>
    </>
  );
}
