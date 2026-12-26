import type { Metadata } from 'next';
import { AskBox } from '@/components/AskBox';

export const metadata: Metadata = {
  title: 'Ask the UH catalog',
  description: 'Ask about any University of Houston course or degree and get a short answer with a link to the catalog section it came from.',
  alternates: { canonical: '/ask' }
};

const EXAMPLES = ['Can I take COSC 3360 before 3320?', 'Which courses require BIOL 1307?', 'What are the prerequisites for ACCT 3367?', 'What counts toward the math minor?'];

export default function AskPage() {
  return (
    <section className="ask" aria-labelledby="ask-title">
      <div className="ask-side">
        <h1 id="ask-title">Ask the catalog</h1>
        <p>AI writes the answer, using only UH catalog sections and degree maps, and links to the ones it used. If they don&apos;t say, it tells you so.</p>
        <p>COSC and MATH sections are from 2026-2027, the other subjects from 2024-2025.</p>
      </div>
      <AskBox examples={EXAMPLES} />
    </section>
  );
}
