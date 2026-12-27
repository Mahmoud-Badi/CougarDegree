'use client';
import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { GradesByCourse, Professor, Taught } from '@/lib/grades';
import { show } from '@/lib/gpa';
import { plural } from '@/lib/names';
import { attemptKey, compare, semesters, teacherOf, type Compared, type Teacher } from '@/lib/report';
import { POINTS, type Attempt } from '@/lib/transcript';
import type { Courses } from '@/lib/types';

type Props = {
  attempts: Attempt[];
  courses: Courses;
  grades: GradesByCourse;
  professors: Record<string, Professor[]>;
  taught: Record<string, Taught>;
  picked: Record<string, string>;
  /** What a course counts for, when its row on the map does not say so */
  countsAs: (attempt: Attempt) => string | undefined;
  onOpen: (code: string) => void;
  onProfessor: (key: string, name: string) => void;
  /** Corrects a grade, or takes the class out with null */
  onGrade: (attempt: Attempt, grade: string | undefined | null) => void;
};

const SORTS = { semester: 'By semester', grade: 'Lowest grade first' } as const;
type Sort = keyof typeof SORTS;

const toneOf = ({ grade, status }: Attempt) => status === 'taking' ? 'now' : status === 'dropped' ? 'out'
  : status === 'failed' || grade?.startsWith('D') ? 'low' : 'good';
const pointsOf = ({ grade, status }: Attempt) => status === 'dropped' ? 4.5 : grade !== undefined && grade in POINTS ? POINTS[grade] : 5;

/** Every class on the transcript: the grade, who taught it, and how it compares */
export function ClassList(props: Props) {
  const [sort, setSort] = useState<Sort>('semester');
  const name = useId();
  const list = semesters(props.attempts).toReversed();
  const row = (attempt: Attempt, i: number, withTerm = false) => <ClassRow key={`${attemptKey(attempt)}${i}`} attempt={attempt} withTerm={withTerm} {...props} />;

  return (
    <>
      <fieldset className="toggle-group">
        <legend className="sr-only">Sort my classes</legend>
        {(Object.keys(SORTS) as Sort[]).map(key => (
          <label key={key}>
            <input type="radio" name={name} checked={sort === key} onChange={() => setSort(key)} />
            {sort === key && <motion.span layoutId={name} className="toggle-mark" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            <span>{SORTS[key]}</span>
          </label>
        ))}
      </fieldset>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={sort} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .18 }}>
          {sort === 'semester' ? (
            <ol className="timeline">
              {list.map(({ term, attempts, own }) => (
                <li key={term ?? 'before'} data-now={attempts.some(a => a.status === 'taking') || undefined}>
                  <h3>{term ?? (attempts.every(a => a.transfer) ? 'Transfer and test credit' : 'Your classes')}
                    <span>{own.hours > 0 ? `${show(own.gpa)} GPA, ` : attempts.some(a => a.status === 'taking') ? 'In progress, ' : ''}{plural(attempts.reduce((sum, a) => sum + (a.repeated || (a.status !== 'passed' && a.status !== 'taking') ? 0 : a.credits), 0), 'credit')}</span></h3>
                  <ul className="classes">{attempts.map((attempt, i) => row(attempt, i))}</ul>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="classes sorted">{props.attempts.toSorted((a, b) => pointsOf(a) - pointsOf(b)).map((attempt, i) => row(attempt, i, true))}</ul>
          )}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function ClassRow({ attempt, withTerm, courses, grades, professors, taught, picked, countsAs, onOpen, onProfessor, onGrade }: Props & { attempt: Attempt; withTerm: boolean }) {
  const { code, grade, status, credits, term, transfer, title, repeated } = attempt;
  const teacher = teacherOf(attempt, taught, picked, professors[code]);
  const compared = compare(attempt, teacher, grades, professors);
  const slot = countsAs(attempt);
  const notes = [withTerm && (term ?? (transfer ? 'Transfer' : '')), plural(credits, 'credit'), repeated && status === 'passed' ? 'repeated, so it counts once' : slot].filter(Boolean);
  return (
    <li className="class">
      <label className="grade" data-tone={toneOf(attempt)} title="Change this grade">
        <span aria-hidden="true">{status === 'taking' ? 'Now' : grade ?? 'Pass'}</span>
        <select aria-label={`Grade in ${code}`} value={grade ?? ''} onChange={event => onGrade(attempt, event.target.value === 'remove' ? null : event.target.value || undefined)}>
          <option value="">In progress</option>
          {grade && !(grade in POINTS) && !['S', 'W'].includes(grade) && <option>{grade}</option>}
          {[...Object.keys(POINTS), 'S', 'W'].map(letter => <option key={letter}>{letter}</option>)}
          <option value="remove">Take this class out</option>
        </select>
      </label>
      <div className="class-name">
        {title ? <span><b>{code}</b> {title}</span>
          : <button type="button" className="link" onClick={() => onOpen(code)}><b>{code}</b> {courses[code]?.title}</button>}
        <small>{notes.join(', ')}</small>
      </div>
      <TeacherOf attempt={attempt} teacher={teacher} past={professors[code] ?? []} onPick={name => onProfessor(attemptKey(attempt), name)} />
      {compared ? <Versus {...compared} /> : <span className="versus" />}
    </li>
  );
}

function TeacherOf({ attempt, teacher, past, onPick }: { attempt: Attempt; teacher: Teacher; past: Professor[]; onPick: (name: string) => void }) {
  const id = useId();
  const [typed, setTyped] = useState('');
  if (attempt.transfer) return <div className="teacher"><small>Taken before UH</small></div>;
  if (teacher.source === 'only' || teacher.source === 'printed') return <div className="teacher"><span>{teacher.name}</span></div>;
  if (teacher.options.length > 1) {
    return (
      <div className="teacher">
        <select aria-label={`Professor for ${attempt.code}`} value={teacher.name ?? ''} data-empty={!teacher.name || undefined} onChange={event => onPick(event.target.value)}>
          <option value="">Who taught it?</option>
          {teacher.name && !teacher.options.includes(teacher.name) && <option>{teacher.name}</option>}
          {teacher.options.map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
    );
  }
  // UH's records do not reach this semester, so the student can say it
  return (
    <form className="teacher" onSubmit={event => { event.preventDefault(); onPick(typed.trim()); }}>
      {teacher.name ? <><span>{teacher.name}</span> <button type="button" className="link" onClick={() => { setTyped(teacher.name!); onPick(''); }}>Change</button></> : (
        <>
          <input aria-label={`Professor for ${attempt.code}`} list={id} value={typed} placeholder="Add your professor" onChange={event => setTyped(event.target.value)}
            onBlur={() => { if (typed.trim()) onPick(typed.trim()); }} />
          <datalist id={id}>{past.map(({ name }) => <option key={name} value={name} />)}</datalist>
        </>
      )}
    </form>
  );
}

/** A small scale from F to A: the line is the usual grade, the dot is the student's */
function Versus({ mine, usual, with: professor }: Compared) {
  const at = (gpa: number) => `${gpa / 4 * 100}%`;
  const gap = mine - usual;
  const words = Math.abs(gap) < .15 ? 'About average' : gap > 0 ? 'Above average' : 'Below average';
  return (
    <span className="versus" title={`The average grade ${professor ? `with ${professor}` : 'in this course'} is ${usual.toFixed(2)}`}>
      <span className="scale" aria-hidden="true">
        <i className="gap" style={{ left: at(Math.min(mine, usual)), width: at(Math.abs(gap)) }} data-below={gap < 0 || undefined} />
        <i className="usual" style={{ left: at(usual) }} /><i className="mine" style={{ left: at(mine) }} data-below={gap <= -.15 || undefined} />
      </span>
      <small>{words}<span className="sr-only">,</span> ({usual.toFixed(2)})</small>
    </span>
  );
}
