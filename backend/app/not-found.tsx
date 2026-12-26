import Link from 'next/link';
import { CourseSearch } from '@/components/CourseSearch';

export default function NotFound() {
  return (
    <section className="lookup">
      <h1>That page isn&apos;t here</h1>
      <div><CourseSearch /><p>Or <Link href="/#majors">pick a major</Link>.</p></div>
    </section>
  );
}
