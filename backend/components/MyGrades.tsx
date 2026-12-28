'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Area } from '@/lib/checklist';
import type { DegreeMap, Node } from '@/lib/degreeMap';
import { levelOf, type GradesByCourse, type Professor, type Taught } from '@/lib/grades';
import { show } from '@/lib/gpa';
import { plural, rowLabel, termName } from '@/lib/names';
import { codesIn } from '@/lib/passed';
import { compare, dropsOf, earned, semesters, standingOf, subjects, teacherOf, unfinished } from '@/lib/report';
import { mismatch, type StudentRecord } from '@/lib/record';
import { weightOf, type PlannedTerm } from '@/lib/schedule';
import { lowGrades, type Attempt } from '@/lib/transcript';
import type { Courses } from '@/lib/types';
import { SaveCopy } from './Backup';
import { ClassList } from './ClassList';
import { GpaChart } from './GpaChart';
import { GpaGoal } from './GpaGoal';
import { Icon } from './Icon';
import { Meter } from './Meter';
import { ProgressRing } from './ProgressRing';
import { TranscriptInput } from './TranscriptInput';
import { loadJson } from './useJson';

type Props = {
  map: DegreeMap;
  /** Credits the degree takes */
  total: number;
  done: ReadonlySet<string>;
  used: Record<string, string>;
  choices: Record<string, number>;
  /** Passed courses the map has no room for */
  extra: string[];
  plan: PlannedTerm[];
  /** Rows that move graduation when they are put off */
  urgent: ReadonlySet<string>;
  areas: Area[];
  courses: Courses;
  grades: GradesByCourse;
  record: StudentRecord;
  onOpen: (id: string) => void;
  onPlan: () => void;
  onChecklist: () => void;
  onRecord: (change: Partial<StudentRecord>) => void;
  onGrade: (attempt: Attempt, grade: string | undefined | null) => void;
  onForget: () => void;
  onText: (text: string) => Promise<boolean>;
};

type Records = { professors: Record<string, Professor[]>; taught: Record<string, Taught> };

/** Who taught what, only for the subjects on this transcript */
function useRecords(attempts: Attempt[]): Records | null {
  const [records, setRecords] = useState<Records | null>(null);
  const key = [...new Set(attempts.filter(a => !a.transfer && !a.title).map(a => a.code.split(' ')[0]))].sort().join();
  useEffect(() => {
    let current = true;
    const load = async <T,>(folder: string): Promise<Record<string, T>> => Object.assign({}, ...await Promise.all(
      key.split(',').filter(Boolean).map(subject => loadJson<Record<string, T>>(`/${folder}/${subject}.json`).catch(() => ({})))));
    void Promise.all([load<Professor[]>('professors'), load<Taught>('taught')]).then(([professors, taught]) => { if (current) setRecords({ professors, taught }); });
    return () => { current = false; };
  }, [key]);
  return records;
}

const creditsOf = (nodes: Node[]) => nodes.reduce((sum, node) => sum + node.credits, 0);

/** A student's own page: how far they are, how it is going, every class, and what comes next */
export function MyGrades(props: Props) {
  const { map, total, done, used, choices, extra, plan, urgent, areas, courses, grades, record, onOpen, onPlan, onChecklist, onRecord, onGrade, onForget, onText } = props;
  const { attempts } = record;
  const records = useRecords(attempts);
  const next = plan[0];
  const left = creditsOf(map.nodes.filter(node => !done.has(node.id)));

  if (attempts.length === 0) {
    return (
      <div className="record">
        <section className="record-empty">
          <div>
            <h2>See how you&apos;re doing</h2>
            <p className="lead">Add your transcript and get every class with its grade and professor, how far you are, and what to take next.</p>
            <p><Link href="/my-grades?example=1">See an example first</Link></p>
          </div>
          <TranscriptInput onText={onText} />
        </section>
        <section><h2>GPA goal</h2><GpaGoal record={record} left={left} next={next?.credits ?? 0} onChange={onRecord} /></section>
      </div>
    );
  }

  const taking = new Set(attempts.filter(a => a.status === 'taking').map(a => a.code));
  const isTaking = (node: Node) => (used[node.id] ? [used[node.id]] : node.codes).some(code => taking.has(code));
  const doneNodes = map.nodes.filter(node => done.has(node.id));
  const now = creditsOf(doneNodes.filter(isTaking));
  const passed = creditsOf(doneNodes) - now;

  const list = semesters(attempts).filter(semester => semester.term && semester.own.hours > 0);
  const compared = records ? attempts.flatMap(a => compare(a, teacherOf(a, records.taught, record.professors, records.professors[a.code]), grades, records.professors) ?? []) : [];
  const above = compared.filter(({ mine, usual }) => mine >= usual).length;
  const own = subjects(attempts);
  const low = lowGrades(attempts);
  const again = unfinished(attempts);
  const dropped = dropsOf(attempts, record.drops);
  const off = mismatch(record);
  const nodeOf = new Map(doneNodes.flatMap(node => codesIn(node, used).map(code => [code, node] as const)));
  const label = (node: Node) => used[node.id] ?? (rowLabel(node, choices[node.id]) || node.title);
  const missing = areas.filter(area => area.passed < area.credits);
  const soon = map.nodes.filter(node => urgent.has(node.id));

  return (
    <div className="record">
      <section className="panels" aria-label="Summary">
        <div className="panel panel-ring">
          <ProgressRing passed={passed} taking={now} total={total} />
          <div>
            <h2>{passed} of {total} credits</h2>
            <ul className="key">
              <li data-passed>{passed} passed</li>
              {now > 0 && <li data-taking>{now} in progress</li>}
              <li data-left>{total - passed - now} left</li>
            </ul>
            <p>{standingOf(earned(attempts))}{plan.length > 0 ? `, on track for ${termName(plan.at(-1)!)}` : ''}</p>
          </div>
        </div>
        <div className="panel panel-gpa">
          <h2>{record.gpa === undefined ? 'No GPA yet' : <><b>{show(record.gpa)}</b> GPA</>}</h2>
          {list.length > 1 ? <GpaChart list={list} /> : <p>The line of your GPA starts after two semesters with grades.</p>}
        </div>
        <div className="panel panel-next">
          <h2>{next ? `Next, ${termName(next)}` : 'Nothing left to plan'}</h2>
          {next && (
            <>
              <ul className="next-list">
                {next.ids.map(id => map.byId.get(id)!).map(node => (
                  <li key={node.id}><button type="button" onClick={() => onOpen(node.id)}>
                    <span><b>{label(node)}</b>{node.item.options && node.title !== label(node) && ` ${node.title}`}{!node.item.options && !used[node.id] && <em> Pick one</em>}</span>
                    {node.rate !== null && <Meter level={levelOf(node.rate)} />}
                  </button></li>
                ))}
              </ul>
              <button type="button" className="text-button" onClick={onPlan}>{plural(next.credits, 'credit')}{weightOf(map, next) === 'heavy' && ', a heavy semester'}. See the whole plan <Icon name="arrow" /></button>
            </>
          )}
        </div>
      </section>

      {record.printed !== undefined && !attempts.some(a => a.term) && (
        <p className="alert" role="status"><b>Add your transcript again.</b> The site now reads semesters, professors and your minors from it. <Link href="/my-grades">Read it again</Link></p>
      )}
      {off && (
        <p className="alert" role="status"><b>Check the grades below.</b> Your transcript prints a {show(off.printed)} GPA{off.printedHours !== undefined && ` from ${off.printedHours} credits`}, but the classes read here make {show(off.counted)}{off.printedHours !== undefined && ` from ${off.countedHours}`}. A class may be missing or read wrong. Tap a grade to fix it.</p>
      )}

      <section>
        <h2>My classes</h2>
        <div className="classes-wrap">
          {records ? (
            <ClassList attempts={attempts} courses={courses} grades={grades} {...records} picked={record.professors ?? {}}
              countsAs={attempt => {
                if (attempt.status !== 'passed' && attempt.status !== 'taking') return undefined;
                if (attempt.title) return 'ask your advisor what it counts for';
                const node = nodeOf.get(attempt.code);
                return node ? node.item.options ? undefined : `counts as ${node.title}` : extra.includes(attempt.code) ? 'not on this degree plan' : undefined;
              }}
              onOpen={code => { const node = nodeOf.get(code) ?? map.nodes.find(other => other.codes.includes(code)); if (node) onOpen(node.id); else location.assign(`/course/${code.toLowerCase().replace(' ', '-')}`); }}
              onProfessor={(key, name) => {
                const { [key]: _, ...rest } = record.professors ?? {};
                onRecord({ professors: name ? { ...rest, [key]: name } : rest });
              }}
              onGrade={onGrade} />
          ) : <div className="skeletons" aria-busy="true"><span className="sr-only">Loading your classes</span>{[0, 1, 2, 3].map(i => <i key={i} />)}</div>}
          <p className="fine">Professors come from your transcript. If it doesn&apos;t name one, they come from UH&apos;s grade records, which go from Fall 2021 to Spring 2026. The scale shows your grade as a dot and the average grade as a line. Tap a grade to correct it.</p>
        </div>
      </section>

      <section>
        <h2>How it&apos;s going</h2>
        <div className="going">
          {compared.length > 0 && (
            <div>
              <p className="big-line">You did as well as the average or better in <b>{above} of {compared.length}</b> classes.</p>
              <p className="fine">Compared with the average grade of past students, with the same professor when that is known.</p>
            </div>
          )}
          {own.length > 0 && (
            <div>
              <h3>GPA by subject</h3>
              <ul className="subject-bars">
                {own.map(({ subject, gpa, classes }) => (
                  <li key={subject}><b>{subject}</b><span className="bar"><i style={{ width: `${gpa / 4 * 100}%` }} /></span><span>{gpa.toFixed(2)} <small>{classes} classes</small></span></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2>What I need</h2>
        <div className="needs-list">
          {again.length > 0 && (
            <div><h3>Failed or dropped</h3><p>You have not passed {again.map(a => a.code).join(', ')} yet. Take {again.length > 1 ? 'them' : 'it'} again only if your degree needs {again.length > 1 ? 'them' : 'it'}.</p></div>
          )}
          {low.length > 0 && (
            <div><h3>Passed with a D</h3><p>Ask your advisor if {low.join(', ')} {low.length > 1 ? 'count' : 'counts'}. Some majors and prerequisites want a C.</p></div>
          )}
          {soon.length > 0 && (
            <div><h3>Don&apos;t put off</h3><p>Later courses wait on {soon.length > 1 ? 'these' : 'this one'}, so a delay moves your graduation.</p>
              <ul className="chips">{soon.slice(0, 6).map(node => <li key={node.id}><button type="button" onClick={() => onOpen(node.id)}>{label(node)}</button></li>)}</ul></div>
          )}
          {missing.length > 0 && (
            <div><h3>Core curriculum</h3><p>{record.coreDone ? 'Your transcript says your core is complete, but these are open on this map. Ask your advisor before you take them.' : `${missing.length} of ${areas.length} areas are still open.`}</p>
              <ul className="chips">{missing.map(area => {
                const row = area.rows.find(node => !done.has(node.id));
                return <li key={area.area}><button type="button" onClick={() => row && onOpen(row.id)}>{area.name} <span>{area.credits - area.passed}</span></button></li>;
              })}</ul></div>
          )}
          {record.coreDone && missing.length === 0 && <div><h3>Core curriculum</h3><p>Done. Your transcript marks it as completed.</p></div>}
          {dropped > 0 && <div><h3>W grades</h3><p>{dropped < 6 ? `You have used ${dropped} of the 6 drops that UH allows in a degree.` : 'You have used all 6 drops that UH allows in a degree, so plan to finish every class you start. Ask your advisor to confirm.'}</p></div>}
          <button type="button" className="text-button" onClick={onChecklist}>Everything else is in the checklist <Icon name="arrow" /></button>
        </div>
      </section>

      <section id="gpa">
        <h2>GPA goal</h2>
        <GpaGoal record={record} left={left + now} next={next?.credits ?? 0} onChange={onRecord} />
      </section>

      <section>
        <h2>My transcript</h2>
        <div className="transcript-end">
          <details className="fold-out"><summary>Read a newer one</summary><TranscriptInput onText={onText} /></details>
          <p>Your grades stay on this device and are never part of a shared link.</p>
          <p>Some phones clear a site you haven&apos;t opened for a week, so save a copy of your grades and plans.</p>
          <p className="keep"><SaveCopy /></p>
          <button type="button" className="text-button" onClick={() => { if (confirm('This deletes your grades from this browser. Your plan stays. Continue?')) onForget(); }}>Forget my grades</button>
        </div>
      </section>
    </div>
  );
}
