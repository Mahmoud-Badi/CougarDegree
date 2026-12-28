import { ViewTransition } from 'react';
import Link from 'next/link';
import { CourseSearch } from '@/components/CourseSearch';
import { Hero } from '@/components/Hero';
import { Showcase } from '@/components/Showcase';
import { courses, degrees, majors } from '@/lib/data';
import { shapeOf } from '@/lib/shapes';

const TOUR = ['computer-science-bs', 'mechanical-engineering-bs', 'accounting-bba', 'biology-bs', 'psychology-bs', 'interior-architecture-bs', 'civil-engineering-bs', 'architecture-barch'];

const anchor = (college: string) => `college-${college.toLowerCase().replace(/[^a-z]+/g, '-')}`;
const colleges = [...Map.groupBy(majors, m => m.college)].sort(([a], [b]) => a.localeCompare(b));

export default function Home() {
  const tour = TOUR.flatMap(id => {
    const degree = degrees.find(d => d.id === id);
    return degree ? [{ id, shape: shapeOf(degree, courses) }] : [];
  });
  return (
    <>
      <Hero majors={majors} tour={tour} />

      <Showcase />

      <section className="majors" id="majors" aria-labelledby="majors-title">
        <h2 id="majors-title">Every degree map</h2>
        <p className="lead">{degrees.length} plans from UH&apos;s own pages, nearly all from 2026-2027. Each page says which year it uses.</p>
        <p className="lead">Doing a minor or a second major too? Open your main major, and add it under My plan.</p>
        <nav className="jump" aria-label="Colleges">
          {colleges.map(([college]) => <a key={college} href={`#${anchor(college)}`}>{college}</a>)}
        </nav>
        {colleges.map(([college, list]) => (
          <div className="college" id={anchor(college)} key={college}>
            <h3>{college}</h3>
            <ul>
              {list.map(m => (
                <li key={m.id}>
                  <Link href={`/major/${m.id}`} prefetch={false}>
                    <ViewTransition name={`major-${m.id}`} share="morph" default="none"><span className="major-name">{m.major}</span></ViewTransition>
                    <span className="major-degree">{m.degree}</span>
                    {m.track && <span className="major-track">{m.track}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="lookup" id="courses" aria-labelledby="courses-title">
        <h2 id="courses-title">Look up any course</h2>
        <div>
          <CourseSearch hideLabel />
          <p>{Object.keys(courses).length.toLocaleString('en-US')} undergraduate courses, each with what you need first, what it opens and which majors ask for it.</p>
          <p>Have a question in your own words? <Link href="/ask">Ask the catalog</Link>.</p>
        </div>
      </section>
    </>
  );
}
