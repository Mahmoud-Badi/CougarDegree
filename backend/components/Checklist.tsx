'use client';
import Link from 'next/link';
import { motion } from 'motion/react';
import { creditsNeeded, type DegreeMap, type Node } from '@/lib/degreeMap';
import { advancedCredits, coreProgress } from '@/lib/checklist';
import type { GradesByCourse } from '@/lib/grades';
import type { Minor } from '@/lib/minors';
import { plural, rowLabel, termName } from '@/lib/names';
import type { PlanState } from '@/lib/planState';
import { weightOf, type PlannedTerm } from '@/lib/schedule';
import type { Courses, Degree } from '@/lib/types';
import { SaveCopy } from './Backup';
import { Programs, type ProgramActions } from './Programs';

type Props = {
  degree: Degree;
  map: DegreeMap;
  done: ReadonlySet<string>;
  state: PlanState;
  plan: PlannedTerm[];
  courses: Courses;
  grades: GradesByCourse;
  minors: Minor[] | null;
  degrees: Degree[] | null;
  programs: ProgramActions;
  /** Opens a row, to pick its course or see its grades */
  onDetails: (id: string) => void;
  onPlan: () => void;
  onTick: (id: string) => void;
};

const POLICIES = 'https://www.uh.edu/provost/students/student-policies';

const RULES = [
  { title: 'Six W grades', text: 'You can drop six courses with a W in your whole degree. After that you finish every class you are in.', link: `${POLICIES}/sixw-limit/` },
  { title: 'Third try costs more', text: 'Texas residents pay a higher rate to take the same course a third time. A W counts as a try.', link: `${POLICIES}/three-peat-rule/` },
  { title: 'Too many credits cost more', text: 'Texas residents can pay a higher rate once they go more than 30 credits past what their degree needs. Think of that before you change majors late.', link: `${POLICIES}/texas-enrollment-cap/` },
  { title: 'A bad first year can be fixed', text: 'A D+ or lower from your first year can be left out of your GPA if you repeat the course at UH within 12 months. Three courses at most.', link: `${POLICIES}/grade-exclusion/` },
  { title: 'Transfer limits', text: 'Up to 66 freshman and sophomore credits can come from a community college. The last 30 credits of your degree are taken at UH, so ask before you take a class elsewhere.', link: 'https://www.uh.edu/transfer-advising-program/_files/tap-advising-syllabus.pdf' }
];

const HELP = [
  { name: 'Academic advising', text: 'Find the advisor for your major', link: 'https://www.uh.edu/undergraduate-academic-advising/' },
  { name: 'LAUNCH', text: 'Tutoring and study help', link: 'https://www.uh.edu/ussc/launch/' },
  { name: 'University Career Services', text: 'Resumes, internships and jobs', link: 'https://www.uh.edu/ucs/' },
  { name: 'Costs and financial aid', text: 'Aid, scholarships and tuition', link: 'https://www.uh.edu/one-stop/financial/' },
  { name: 'Counseling (CAPS)', text: 'When it gets to be too much', link: 'https://www.uh.edu/caps/' },
  { name: 'The Honors College', text: 'Smaller classes and research', link: 'https://www.uh.edu/honors/' }
];

/** Everything between a student and graduation, with what to do about it */
export function Checklist(props: Props) {
  const { degree, map, done, state, plan, courses, grades, minors, degrees, programs, onDetails, onPlan, onTick } = props;
  const creditsOf = (nodes: Node[]) => nodes.reduce((sum, node) => sum + node.credits, 0);
  const passed = map.nodes.filter(node => done.has(node.id));
  const open = map.nodes.filter(node => !done.has(node.id));
  const areas = degree.entry ? [] : coreProgress(map, done, courses);
  const rows = map.nodes.map(node => node.id);
  const needed = creditsNeeded(map, degree);
  const next = plan[0];
  const last = plan.at(-1);
  const codesOf = (nodes: Node[]) => nodes.flatMap(node => state.used[node.id] ? [state.used[node.id]] : node.codes);
  const nameOf = (node: Node) => state.used[node.id] ?? (rowLabel(node, state.choices[node.id]) || node.title);
  const coreTotal = areas.reduce((sum, area) => sum + area.credits, 0);
  const advanced = advancedCredits(map, rows, state.used);

  const todo = [
    { id: 'advisor', title: `See your advisor before you register${next ? ` for ${termName(next)}` : ''}`, text: 'Bring this plan. They know what your own record needs.', link: 'https://uh.navigate.eab.com/', label: 'Book it in Navigate' },
    { id: 'year', title: 'Ask which catalog year you follow', text: `This plan uses ${degree.year}. Your rules come from the year you started, unless you changed it.` },
    { id: 'grades', title: 'Ask which grades your major accepts', text: 'Some majors want a C or a set GPA in their own courses. That is not checked here.' },
    ...state.minors.flatMap(id => minors?.find(minor => minor.id === id && !minor.major) ?? []).map(({ id, name, url }) =>
      ({ id: `minor-${id}`, title: `Declare your ${name} minor`, text: 'It does not show up by itself when you finish the courses. Ask the department for an official minor plan.', link: url, label: "UH's page" })),
    ...(state.second ? [{ id: 'second', title: 'Declare your second major', text: 'See an advisor in both departments first. They tell you if yours is one degree or two.' }] : []),
    ...(degree.entry ? [] : [{ id: 'internship', title: 'Get help finding an internship', text: 'Career Services reads resumes and lists internships.', link: 'https://www.uh.edu/ucs/', label: 'Career Services' }]),
    { id: 'apply', title: `Apply to graduate${last ? ` when ${termName(last)} starts` : ''}`, text: 'Nobody does it for you, and you need it even if you skip the ceremony. In AccessUH, open myUH, then Advising, then Apply for graduation. It has a deadline.', link: 'https://www.uh.edu/commencement/faqs/index.php', label: 'Dates and steps' }
  ];

  return (
    <div className="checklist">
      {next && (
        <section>
          <h2>Next up</h2>
          <div>
            <p className="next-term"><b>{termName(next)}</b>, {plural(next.credits, 'credit')}{weightOf(map, next) === 'heavy' && ', a heavy semester'}</p>
            <ul className="next-courses">
              {next.ids.map(id => map.byId.get(id)!).map(node => (
                <li key={node.id}><button type="button" onClick={() => onDetails(node.id)}>
                  <b>{nameOf(node)}</b>{nameOf(node) !== node.title && !state.used[node.id] && <span>{node.title}</span>}
                  {node.codes.length === 0 && !state.used[node.id] && <em>Pick a course</em>}
                </button></li>
              ))}
            </ul>
            <button type="button" className="button-quiet" onClick={onPlan}>See every semester</button>
          </div>
        </section>
      )}

      <section>
        <h2>Degree</h2>
        <div>
          <Progress name="All credits" value={creditsOf(passed)} total={needed} />
          {needed > creditsOf(map.nodes) && <p className="fine">The rows on UH&apos;s map add up to {creditsOf(map.nodes)}, but the degree takes {needed}. Ask your advisor what fills the rest, such as a 4 credit course or one more elective.</p>}
          {advanced > 0 && <Progress name="3000 and 4000 level" value={advancedCredits(map, done, state.used)} total={advanced} />}
          {areas.length > 0 && (
            <>
              <Progress name="Core curriculum" value={areas.reduce((sum, area) => sum + area.passed, 0)} total={coreTotal} />
              <ul className="areas">
                {areas.map(area => {
                  const waiting = area.rows.filter(node => !done.has(node.id));
                  return (
                    <li key={area.area} data-done={area.passed >= area.credits || undefined}>
                      <b>{area.name}</b>
                      <span>{area.passed} of {area.credits}</span>
                      <div>{waiting.length === 0 ? 'Done' : waiting.map(node => (
                        <button key={node.id} type="button" className="link" onClick={() => onDetails(node.id)}>
                          {node.item.core && !state.used[node.id] ? 'Pick a course' : nameOf(node)}
                        </button>
                      ))}</div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <p className="fine">Your college also sets a minimum number of advanced credits. Ask your advisor for it.</p>
        </div>
      </section>

      {!degree.entry && (
        <section id="minor">
          <h2>Minors and second major</h2>
          <div className="minor">
            {minors ? <Programs {...programs} minors={minors} degrees={degrees} degree={degree} map={map} state={state} passed={[...codesOf(passed), ...state.extra]} planned={codesOf(open)}
              courses={courses} grades={grades} /> : <p>Loading minors</p>}
          </div>
        </section>
      )}

      <section>
        <h2>To do</h2>
        <ul className="todo">
          {todo.map(({ id, title, text, link, label }) => (
            <li key={id}>
              <label><input type="checkbox" checked={state.ticked.includes(id)} onChange={() => onTick(id)} /><b>{title}</b></label>
              <p>{text}{link && <> <a href={link}>{label}</a></>}</p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>UH rules</h2>
        <div>
          <ul className="uh-rules">
            {RULES.map(rule => <li key={rule.title}><b>{rule.title}</b><p>{rule.text} <a href={rule.link} aria-label={`UH's page: ${rule.title}`}>UH&apos;s page</a></p></li>)}
          </ul>
        </div>
      </section>

      <section>
        <h2>Keep your plan</h2>
        <div>
          <p>Your plan is only in this browser, and some phones clear a site you haven&apos;t opened for a week. Save a copy, then open it on any device from <Link href="/my-grades">My grades</Link>.</p>
          <p className="keep"><SaveCopy /></p>
        </div>
      </section>

      <section>
        <h2>Get help</h2>
        <ul className="help">
          {HELP.map(({ name, text, link }) => <li key={name}><a href={link}><b>{name}</b></a> {text}</li>)}
        </ul>
      </section>
    </div>
  );
}

function Progress({ name, value, total }: { name: string; value: number; total: number }) {
  return (
    <div className="progress" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-valuetext={`${value} of ${total} credits`}>
      <b>{name}</b>
      <span className="bar"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: total === 0 ? 0 : value / total }} transition={{ type: 'spring', stiffness: 120, damping: 24 }} /></span>
      <span>{value} of {total}</span>
    </div>
  );
}
