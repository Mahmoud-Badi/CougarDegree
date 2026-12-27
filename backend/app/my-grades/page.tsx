import type { Metadata } from 'next';
import { TranscriptStart } from '@/components/TranscriptStart';
import { majors } from '@/lib/data';

const title = 'See your grades, GPA and what to take next';
const description = 'Add your UH transcript and see every class with its grade and professor, how much of your degree is done and what comes next. It is read on your device.';
export const metadata: Metadata = { title, description, alternates: { canonical: '/my-grades' }, openGraph: { title, description, url: '/my-grades' } };

export default function MyGradesPage() {
  return <TranscriptStart majors={majors} />;
}
