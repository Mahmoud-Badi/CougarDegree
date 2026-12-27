import { levelOf, oneIn, struggled, sum, type Grades } from '@/lib/grades';
import { Meter } from './Meter';

const NAMES = ['A', 'B', 'C', 'D', 'F', 'Dropped'];
const LEVELS = { low: 'Low difficulty', medium: 'Medium difficulty', high: 'High difficulty' };

/** How past students did in one course */
export function GradeSummary({ grades }: { grades?: Grades }) {
  if (!grades?.counts) return <p>Fewer than 20 grades on record since Fall 2021, so there is nothing fair to show.</p>;
  const { counts, gpa } = grades;
  const total = sum(counts);
  const rate = struggled(counts);
  const level = levelOf(rate);
  const largest = Math.max(...counts);
  return (
    <div className="grades">
      <p className="grades-level" data-level={level}><Meter level={level} /> <b>{LEVELS[level]}</b></p>
      <p className="grades-lead">{oneIn(rate)}{rate < .005 ? ' of the students' : ' students'} got a D or an F, or dropped it.</p>
      <ul className="grade-bars" aria-label="Share of students by grade">
        {counts.map((count, i) => (
          <li key={NAMES[i]} data-struggled={i > 2 || undefined} style={{ '--share': count / largest, '--row': i } as React.CSSProperties}>
            <span>{NAMES[i]}</span>
            <i />
            <span>{count > 0 && count / total < .01 ? '<1' : Math.round(count / total * 100)}%</span>
          </li>
        ))}
      </ul>
      <p className="fine">Average GPA {gpa!.toFixed(2)}, from {sum(counts.slice(0, 5)).toLocaleString('en-US')} grades between Fall 2021 and Spring 2026. Grades show how hard a course is, not how many hours it takes.</p>
    </div>
  );
}

/** A sentence about when a course runs, or nothing when the records do not say */
export function runsText({ only, summer }: Grades = {}): string {
  if (only) return `Only runs in ${only.toLowerCase()}${summer ? ' and summer' : ''}, going by the last five years.`;
  return summer ? 'Usually runs in summer too.' : '';
}
