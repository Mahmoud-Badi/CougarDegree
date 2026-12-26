import Link from 'next/link';
import { courseUrl } from '@/lib/names';

type Entry = { code: string; title: string; note?: string };

/** One course between what it needs and what it opens. The arrows are drawn with CSS, so the page needs no script. */
export function CourseMap({ course, needs, opens }: { course: Entry; needs: Entry[][]; opens: Entry[] }) {
  const card = ({ code, title, note }: Entry) => (
    <Link className="mini" href={courseUrl(code)} prefetch={false}><b>{code}</b> {title}{note && <small>{note}</small>}</Link>
  );
  return (
    <div className="course-map">
      <div className="course-map-side needs">
        <h2>Take first</h2>
        {needs.length === 0 ? <p>No course needed first.</p> : (
          <ul>{needs.map(group => (
            <li key={group[0].code}>
              {group.map((entry, i) => <div key={entry.code}>{i > 0 && <span className="or">or</span>}{card(entry)}</div>)}
            </li>
          ))}</ul>
        )}
      </div>
      <div className="course-map-center"><b>{course.code}</b><span>{course.title}</span></div>
      <div className="course-map-side opens">
        <h2>Then you can take</h2>
        {opens.length === 0 ? <p>No other course asks for it.</p> : <ul>{opens.map(entry => <li key={entry.code}>{card(entry)}</li>)}</ul>}
      </div>
    </div>
  );
}
