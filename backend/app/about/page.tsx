import type { Metadata } from 'next';
import Link from 'next/link';
import { classes, courses, degrees, grades, minors } from '@/lib/data';
import { CATALOG, PUBLIC_DATA, REPO, UH_MAPS } from '@/lib/site';

export const metadata: Metadata = {
  title: 'About and data sources',
  description: 'Where CougarDegree gets its degree maps, prerequisites and grades, how the planner works and what it does not check.',
  alternates: { canonical: '/about' }
};

export default function AboutPage() {
  const years = Object.groupBy(Object.values(courses), course => course.year);
  const count = (year: keyof typeof years) => (years[year]?.length ?? 0).toLocaleString('en-US');
  return (
    <article className="about">
      <h1>About</h1>
      <p className="lead">I&apos;m a computer science student at UH. I built this because planning a degree means reading a PDF, a catalog and a prerequisite list side by side.</p>

      <h2>Where the data comes from</h2>
      <ul>
        <li><b>{degrees.length} degree plans.</b> Nearly all are the four-year academic maps UH publishes for <a href={UH_MAPS}>UHin4</a>. A program reads each PDF and checks that its credits add up to the total UH printed. Architecture, Multidisciplinary Engineering and two nursing programs have no map, so theirs were typed in from the plans their colleges post. Each page names its source and year.</li>
        <li><b>{minors.filter(minor => !minor.major).length} minors</b> are on UH&apos;s list. For {minors.filter(minor => !minor.major && minor.rules).length} of them the course list is here too, taken from open UH pages. The others are only in UH&apos;s catalog, so you paste the list yourself.</li>
        <li><b>{count('2024-2025')} courses</b> and their prerequisites come from the 2024-2025 <a href={CATALOG}>undergraduate catalog</a>, collected by the <a href={PUBLIC_DATA}>CougarGrades public data project</a>.</li>
        <li><b>{count('2026-2027')} COSC and MATH courses</b> come from the 2026-2027 catalog.</li>
        <li><b>{count('map')} courses</b> are on a degree plan but not in the catalog data, so their prerequisites are missing here.</li>
        <li><b>Past grades for {Object.values(grades).filter(g => g.counts).length.toLocaleString('en-US')} courses</b> come from the records UH releases through public records requests, also collected by <a href={PUBLIC_DATA}>CougarGrades</a>. They run from Fall 2021 to Spring 2026, without summer 2025. Grades of a course or professor with fewer than 20 are not shown.</li>
        <li><b>Classes, times and seats for {Object.keys(classes.terms).join(' and ')}</b> come from <a href="https://classbrowser.uh.edu">UH&apos;s public class search</a>, saved on {new Date(`${classes.checked}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. That is {Object.values(classes.terms).reduce((sum, term) => sum + Object.values(term.courses).flat().length, 0).toLocaleString('en-US')} classes. Study abroad and independent study are left out. Seats change all day, so every class links to UH&apos;s page with the numbers as they are now.</li>
        <li><b>Professors on your grades page</b> come from your transcript. If it doesn&apos;t name one, the same records say who taught the course that semester. When it was only one person, the name is filled in. Otherwise you pick it.</li>
      </ul>

      <h2>How the planner works</h2>
      <p>It keeps UH&apos;s own semester order when that still fits. When it doesn&apos;t, it tries dozens of orders for your remaining courses, keeps the one that finishes in the fewest semesters under your credit limit, then evens out the load. No AI is involved, and the same courses always give the same plan.</p>

      <h2>What &ldquo;difficulty&rdquo; and &ldquo;heavy&rdquo; mean</h2>
      <p>Difficulty is the share of past students who got a D or an F, or dropped: high from 20%, medium from 10%. A semester&apos;s weight is its credits, counted up more for courses where many struggled. It is called heavy when it weighs more than about 5 in 6 of the semesters on UH&apos;s own maps, and light when it is among the lightest tenth. Both come from grades, so they say nothing about hours of work, and a small upper-level class can look easier than it is.</p>
      <p>A course counts as fall-only or spring-only when it ran in at least three of the last five years and never in the other season. The plan then keeps it there, unless UH&apos;s own map says otherwise.</p>

      <h2>Which classes fit a row</h2>
      <p>Core areas use the courses UH approved. For a row like &ldquo;COSC Advanced Elective&rdquo; the list goes by the subject and level in its name, so it can include a course your department doesn&apos;t accept. When a name says too little, the page tells you and you can search all courses.</p>
      <p>The notes on professors compare their grades with everyone else&apos;s in the same course. They are not reviews. For those there is a link to Rate My Professors, whose terms don&apos;t allow copying them here.</p>

      <h2>How My week picks classes</h2>
      <p>It goes through the ways to combine the classes of your planned courses, drops the ones where two meet at once or that don&apos;t fit the times you asked for, and shows the five where the professors gave the highest average grades in the same course before. A professor with no grades there counts as slightly below the course average. High grades can also mean an easier grader, so read the reviews too.</p>
      <p>When you let it fill an open spot, it takes a course you have the prerequisites for, with seats left, where the fewest past students got a D or an F, or dropped.</p>
      <p>UH says whether a class is in person or online, and whether an online class has its exams on campus. It doesn&apos;t say how attendance or homework works. For that, look at the reviews or a past syllabus.</p>

      <h2>What it doesn&apos;t check</h2>
      <p>Minimum grades, residency, your college&apos;s advanced hours, transfer rules, admission to a college, which lab belongs to which lecture, and seats saved for certain majors. If you started before Fall 2026, your requirements may come from an older catalog.</p>

      <h2 id="privacy">Your privacy</h2>
      <p>Your courses and grades stay in your browser, and your transcript is read there too, never uploaded. Sharing puts your plan in the link itself, without your grades. Questions you ask the catalog are sent to Google Gemini and kept without your name, so the same question gets the same answer. The site counts page visits without cookies.</p>
      <p>Mistakes you report are kept with the page you were on, without a name or an address.</p>
      <p>Your plan is not on a server, so if you clear your browser, it is gone. Some phones also clear a site you haven&apos;t opened for a week. Save a copy from your checklist or grades page, or keep your share link.</p>

      <h2>Found a mistake?</h2>
      <p><Link href="/report?page=/about">Tell me here</Link>, no account needed. The <a href={REPO}>code</a> is public too.</p>
    </article>
  );
}
