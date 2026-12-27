'use client';

/** Only when the layout itself breaks, so it brings its own styles */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ font: '1.1rem/1.5 system-ui, sans-serif', maxWidth: '36rem', margin: '15vh auto', padding: '0 1.25rem' }}>
        <title>Something broke | CougarDegree</title>
        <h1>Something broke</h1>
        <p>Your plan and grades are still saved in this browser.</p>
        <button type="button" onClick={reset} style={{ minHeight: '2.75rem', padding: '0 1.1rem', border: 0, borderRadius: 8, background: '#c8102e', color: '#fff', font: 'inherit', fontWeight: 600 }}>Try again</button>
      </body>
    </html>
  );
}
