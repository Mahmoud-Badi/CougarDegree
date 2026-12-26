import type { Metadata } from 'next';
import { courses, degrees } from '@/lib/data';
import { CATALOG, FEEDBACK, PUBLIC_DATA, REPO, UH_MAPS } from '@/lib/site';

export const metadata: Metadata = {
  title: 'About and data sources',
  description: 'Where CougarDegree gets its degree maps and prerequisites, how the planner works and what it does not check.',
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
        <li><b>{degrees.length} degree maps</b> are the 2026-2027 four-year academic maps UH publishes for <a href={UH_MAPS}>UHin4</a>. A program reads each PDF and checks that its credits add up to the total UH printed.</li>
        <li><b>{count('2024-2025')} courses</b> and their prerequisites come from the 2024-2025 <a href={CATALOG}>undergraduate catalog</a>, collected by the <a href={PUBLIC_DATA}>CougarGrades public data project</a>.</li>
        <li><b>{count('2026-2027')} COSC and MATH courses</b> come from the 2026-2027 catalog.</li>
        <li><b>{count('map')} courses</b> are on a map but not in the catalog data, so their prerequisites are missing here.</li>
      </ul>

      <h2>How the planner works</h2>
      <p>It keeps UH&apos;s own semester order when that still fits. When it doesn&apos;t, it tries dozens of orders for your remaining courses, keeps the one that finishes in the fewest semesters under your credit limit, then evens out the load. No AI is involved, and the same courses always give the same plan.</p>

      <h2>What it doesn&apos;t check</h2>
      <p>Minimum grades, GPA, residency, advanced hours, transfer rules, admission to a college, and which semester a class runs. If you started before Fall 2026, your requirements may come from an older catalog.</p>

      <h2>Your data</h2>
      <p>Your courses stay in your browser, and a pasted transcript is read there too. Sharing puts your plan in the link itself. Questions you ask the catalog are sent to Google Gemini and kept without your name, so the same question gets the same answer.</p>

      <h2>Found a mistake?</h2>
      <p><a href={FEEDBACK}>Open an issue on GitHub</a> with the major and the course. The <a href={REPO}>code</a> is public too.</p>
    </article>
  );
}
