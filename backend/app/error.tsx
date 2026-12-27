'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { SaveCopy } from '@/components/Backup';

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <section className="lookup">
      <h1>Something broke</h1>
      <div>
        <p>Your plan and grades are still saved in this browser. Try again first. If it keeps happening, save a copy and tell me what you did.</p>
        <p className="keep"><button type="button" className="button" onClick={reset}>Try again</button> <SaveCopy /></p>
        <p><Link href="/report">Report it</Link> or <Link href="/">go to the home page</Link>.</p>
      </div>
    </section>
  );
}
