import Link from 'next/link';
import { courses, degrees, grades, professors } from '@/lib/data';
import { buildDegreeMap } from '@/lib/degreeMap';
import { EXAMPLE, EXAMPLE_MAJOR, EXAMPLE_PROFESSORS } from '@/lib/example';
import { show } from '@/lib/gpa';
import { courseUrl, plural, rowLabel, termName } from '@/lib/names';
import { markPassed } from '@/lib/passed';
import { emptyState, startAfter } from '@/lib/planState';
import { recordOf } from '@/lib/record';
import { compare, teacherOf } from '@/lib/report';
import { planRest, weightOf } from '@/lib/schedule';
import { readTranscript, settle } from '@/lib/transcript';
import { GradeSummary } from './GradeSummary';
import { Icon } from './Icon';

const SHOWN = ['COSC 3320', 'COSC 2425', 'COSC 1437', 'PHYS 2325'];
const COURSE = 'MATH 2414';

/** What the app does, shown with the same code on the made-up student */
export function Showcase() {
  const degree = degrees.find(d => d.id === EXAMPLE_MAJOR)!;
  const map = buildDegreeMap(degree, courses, {}, grades);
  const record = recordOf(readTranscript(EXAMPLE, new Set(Object.keys(courses))));
  const { passed, taking } = settle(record.attempts);
  const before = markPassed(map, courses, passed, new Set(), {});
  const all = markPassed(map, courses, [...passed, ...taking], new Set(), {});
  const credits = (ids: string[]) => ids.reduce((sum, id) => sum + map.byId.get(id)!.credits, 0);
  const total = credits(map.nodes.map(node => node.id));
  const share = (ids: string[]) => credits(ids) / total;
  const blank = emptyState(map, new Date(2026, 11, 1));
  const plan = planRest(map, new Set(all.rows), { ...blank, start: startAfter(record.attempts.filter(a => a.status === 'taking').map(a => a.term), blank) });

  return (
    <section className="showcase" aria-labelledby="showcase-title">
      <h2 id="showcase-title">Your whole degree in one place</h2>
      <p className="lead">This is a made-up computer science student. Yours takes one PDF, and it is read on your device.</p>
      <div className="showcase-grid">
        <article className="demo demo-grades">
          <h3>Every grade and professor</h3>
          <div className="demo-top">
            <div className="ring">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="ring-track" cx="60" cy="60" r="52" />
                <circle className="ring-taking" cx="60" cy="60" r="52" pathLength="1" strokeDasharray={`${share(all.rows)} 1`} transform="rotate(-90 60 60)" />
                <circle className="ring-passed" cx="60" cy="60" r="52" pathLength="1" strokeDasharray={`${share(before.rows)} 1`} transform="rotate(-90 60 60)" />
              </svg>
              <p><b>{Math.floor(share(before.rows) * 100)}%</b><span>done</span></p>
            </div>
            <p><b>{show(record.gpa!)}</b> GPA, and {total - credits(all.rows)} credits left after this semester.</p>
          </div>
          <ul className="classes">
            {SHOWN.map(code => {
              const attempt = record.attempts.find(a => a.code === code)!;
              const teacher = teacherOf(attempt, {}, EXAMPLE_PROFESSORS, professors[code]);
              const compared = compare(attempt, teacher, grades, professors);
              const gap = compared ? compared.mine - compared.usual : 0;
              return (
                <li className="class" key={code}>
                  <span className="grade" data-tone={attempt.status === 'dropped' ? 'out' : attempt.grade!.startsWith('D') ? 'low' : undefined}>{attempt.grade}</span>
                  <div className="class-name"><b>{code}</b> {courses[code].title}<small>{[attempt.term, teacher.name].filter(Boolean).join(', ')}</small></div>
                  <small>{compared && `${Math.abs(gap) < .15 ? 'About' : gap > 0 ? 'Above' : 'Below'} average (${compared.usual.toFixed(2)})`}</small>
                </li>
              );
            })}
          </ul>
          <Link className="text-button" href={`/major/${EXAMPLE_MAJOR}?view=grades&example=1`} prefetch={false}>Open this student&apos;s page <Icon name="arrow" /></Link>
        </article>

        <article className="demo demo-course">
          <h3>How hard a class was</h3>
          <p><b>{COURSE}</b> {courses[COURSE].title}</p>
          <GradeSummary grades={grades[COURSE]} />
          <Link className="text-button" href={courseUrl(COURSE)} prefetch={false}>See it by professor <Icon name="arrow" /></Link>
        </article>

        <article className="demo demo-plan">
          <h3>The semesters you have left</h3>
          <ol>
            {plan.map((term, t) => {
              const weight = weightOf(map, term);
              return (
                <li key={termName(term)} style={{ '--column': t } as React.CSSProperties}>
                  <b>{termName(term)}</b><small>{plural(term.credits, 'credit')}{weight && `, ${weight}`}</small>
                  <ul>{term.ids.map(id => { const node = map.byId.get(id)!; return <li key={id} data-open={!node.item.options || undefined}>{rowLabel(node) || node.title}</li>; })}</ul>
                </li>
              );
            })}
          </ol>
          <Link className="text-button" href={`/major/${EXAMPLE_MAJOR}?view=week&example=1`} prefetch={false}>Build this student&apos;s week <Icon name="arrow" /></Link>
        </article>
      </div>
    </section>
  );
}
