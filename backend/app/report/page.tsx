import type { Metadata } from 'next';
import { ReportForm } from '@/components/ReportForm';
import { FEEDBACK } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Report a mistake',
  description: 'Tell me what is wrong or missing on CougarDegree. No account needed.',
  alternates: { canonical: '/report' }
};

export default function ReportPage() {
  return (
    <section className="ask">
      <div className="ask-side">
        <h1>Report a mistake</h1>
        <p>A wrong prerequisite, a class your transcript lost, a missing minor, or something you wish this did. It goes straight to me, the student who built this.</p>
        <p>I can&apos;t reply, since this asks for no name or email. If you want an answer, <a href={FEEDBACK}>open an issue on GitHub</a>.</p>
      </div>
      <ReportForm />
    </section>
  );
}
