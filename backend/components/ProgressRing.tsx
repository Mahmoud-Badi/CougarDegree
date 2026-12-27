'use client';
import { motion } from 'motion/react';

const R = 52;
const AROUND = 2 * Math.PI * R;

/** Passed credits as a solid arc, the ones being taken now after it */
export function ProgressRing({ passed, taking, total }: { passed: number; taking: number; total: number }) {
  const part = (credits: number) => total === 0 ? 0 : credits / total;
  const percent = Math.floor(part(passed) * 100);
  const arc = (from: number, share: number) => ({
    initial: { strokeDasharray: `0 ${AROUND}` },
    animate: { strokeDasharray: `${Math.max(0, part(share) * AROUND)} ${AROUND}` },
    transition: { type: 'spring', stiffness: 60, damping: 18, delay: from > 0 ? .25 : 0 } as const,
    transform: `rotate(${-90 + part(from) * 360} 60 60)`
  });
  return (
    <div className="ring" role="progressbar" aria-label="Degree progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={passed}
      aria-valuetext={`${passed} of ${total} credits passed${taking > 0 ? `, ${taking} more this semester` : ''}`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="ring-track" cx="60" cy="60" r={R} />
        {taking > 0 && <motion.circle className="ring-taking" cx="60" cy="60" r={R} {...arc(passed, taking)} />}
        {passed > 0 && <motion.circle className="ring-passed" cx="60" cy="60" r={R} {...arc(0, passed)} />}
      </svg>
      <p><b>{percent}%</b><span>done</span></p>
    </div>
  );
}
