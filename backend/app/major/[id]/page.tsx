import { ViewTransition } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Planner } from '@/components/Planner';
import { courses, degrees, grades } from '@/lib/data';
import type { CourseName } from '@/lib/majors';
import { fullName } from '@/lib/names';
import { UH_MAPS } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => degrees.map(({ id }) => ({ id }));

const find = (id: string) => degrees.find(d => d.id === id);

export async function generateMetadata({ params }: PageProps<'/major/[id]'>): Promise<Metadata> {
  const degree = find((await params).id);
  if (!degree) return {};
  const title = `${fullName(degree)} degree plan at UH`;
  const description = `The University of Houston ${degree.major} ${degree.degree} as a map: ${degree.credits} credits, every course and prerequisite. Tap what you've passed and plan the rest.`;
  return { title, description, alternates: { canonical: `/major/${degree.id}` }, openGraph: { title, description, url: `/major/${degree.id}` } };
}

export default async function MajorPage({ params }: PageProps<'/major/[id]'>) {
  const degree = find((await params).id);
  if (!degree) notFound();

  const items = degree.terms.flatMap(term => term.items);
  const codes = new Set(items.flatMap(item => item.options?.flat() ?? []));
  const onMap = Object.fromEntries([...codes].map(code => [code, courses[code]]));
  const core = Object.fromEntries([...new Set(items.flatMap(item => item.core ?? []))].map(area => [area,
    Object.entries(courses).filter(([, course]) => course.core?.includes(area)).map(([code, course]): CourseName => [code, course.title])]));
  const past = Object.fromEntries([...codes, ...Object.values(core).flat().map(([code]) => code)].flatMap(code => grades[code] ? [[code, grades[code]]] : []));
  const related = degrees.filter(d => d.major === degree.major && d.id !== degree.id);

  return (
    <>
      <section className="major-head">
        <ViewTransition name={`major-${degree.id}`} share="morph" default="none"><h1>{degree.major}</h1></ViewTransition>
        <p>
          {degree.degree}{degree.track && `, ${degree.track}`}, {degree.credits} credits. <a href={degree.source}>UH&apos;s {degree.year} {degree.source.includes('/maps/') ? 'map' : 'degree plan'}</a>
          {related.length > 0 && <> Also as {related.map((d, i) => <span key={d.id}>{i > 0 && ', '}<Link href={`/major/${d.id}`}>{d.degree}{d.track && ` ${d.track}`}</Link></span>)}</>}
        </p>
        {(degree.entry || degree.note) && <p>{degree.entry} {degree.note}</p>}
      </section>
      <Planner degree={degree} courses={onMap} core={core} grades={past} />
      <section className="check">
        <h2>Check these yourself</h2>
        <ul>
          <li><b>Your catalog year.</b> This comes from {degree.year}. If you started in another year, you probably follow the map of that year, which UH keeps on its <a href={UH_MAPS}>maps page</a>.</li>
          <li><b>When a class runs.</b> The plan avoids semesters a course has not run in for five years. It does not know next semester&apos;s class schedule.</li>
          <li><b>How hard it is for you.</b> Difficulty and heavy semesters come from past grades. They say nothing about hours of work or your own strengths.</li>
          <li><b>Rules outside the map.</b> Minimum grades, residency, your college&apos;s advanced hours and admission to the college are not checked here.</li>
          <li><b>Recent changes.</b> Prerequisites come from the 2024-2025 catalog, except COSC and MATH, which are 2026-2027.</li>
        </ul>
      </section>
    </>
  );
}
