'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { after, averageFor, show } from '@/lib/gpa';
import { lowGrades } from '@/lib/transcript';
import type { StudentRecord } from '@/lib/record';
import { TranscriptInput } from './TranscriptInput';

type Props = {
  record: StudentRecord;
  /** Credits left in the degree, and in the next semester of the plan */
  left: number;
  next: number;
  onChange: (change: Partial<StudentRecord>) => void;
  onForget: () => void;
  onText: (text: string) => Promise<boolean>;
};

const number = (text: string, max: number) => {
  const value = Number(text);
  return text.trim() === '' || Number.isNaN(value) || value < 0 ? undefined : Math.min(value, max);
};

/** What a target GPA asks of the credits that are left */
export function GpaGoal({ record, left, next, onChange, onForget, onText }: Props) {
  const [average, setAverage] = useState(3.5);
  const { gpa, hours, target = 3.5, attempts } = record;
  const now = gpa !== undefined && hours ? { gpa, hours } : null;
  const needed = now && left > 0 ? averageFor(now, target, left) : null;
  const best = now && after(now, { gpa: 4, hours: left });
  const low = lowGrades(attempts);
  const dropped = attempts.filter(attempt => attempt.status === 'dropped').length;

  return (
    <div className="gpa">
      <div>
        <div className="gpa-now">
          <label>UH GPA <input type="number" inputMode="decimal" min={0} max={4} step={.001} value={gpa ?? ''} placeholder="3.20" onChange={event => onChange({ gpa: number(event.target.value, 4) })} /></label>
          <label>UH credits with a grade <input type="number" inputMode="numeric" min={0} max={250} value={hours ?? ''} placeholder="45" onChange={event => onChange({ hours: number(event.target.value, 250) })} /></label>
        </div>
        <label className="slider"><span>I want to graduate with <b>{target.toFixed(2)}</b></span>
          <input type="range" min={2} max={4} step={.05} value={target} onChange={event => onChange({ target: Number(event.target.value) })} /></label>
        {needed !== null && best && (
          <p className="gpa-answer" aria-live="polite">
            {needed > 4 ? <>Not reachable in {left} credits. Straight A&apos;s would bring you to <b>{show(best.gpa)}</b>.</>
              : needed <= 0 ? <>You will be above {target.toFixed(2)} whatever happens.</>
              : <>You need to average <motion.b key={needed.toFixed(2)} initial={{ opacity: .3 }} animate={{ opacity: 1 }}>{(Math.ceil(needed * 100 - 1e-6) / 100).toFixed(2)}</motion.b> over the {left} credits you have left.</>}
          </p>
        )}
        {now && next > 0 && (
          <>
            <label className="slider"><span>If I average <b>{average.toFixed(2)}</b> next semester</span>
              <input type="range" min={0} max={4} step={.05} value={average} onChange={event => setAverage(Number(event.target.value))} /></label>
            <p className="gpa-answer">My GPA becomes <b>{show(after(now, { gpa: average, hours: next }).gpa)}</b>.</p>
          </>
        )}
        {!now && <p className="fine">Fill in the two numbers, or let your transcript do it.</p>}
        <p className="fine">UH averages every attempt at a course, so a repeat does not replace the old grade. Transfer credits don&apos;t count in a UH GPA. <a href="https://www.uh.edu/ussc/gpa-calculator/index.php">UH&apos;s GPA page</a></p>
      </div>
      <div>
        {attempts.length === 0 ? <><h3>Fill it from my transcript</h3><TranscriptInput onText={onText} /></> : (
          <>
            <h3>From your transcript</h3>
            <ul className="facts">
              <li><b>{attempts.filter(attempt => attempt.status === 'passed').length}</b> passed, <b>{attempts.filter(attempt => attempt.status === 'taking').length}</b> in progress, <b>{attempts.filter(attempt => attempt.status === 'failed').length}</b> failed</li>
              {dropped > 0 && <li><b>{dropped} W</b>. UH allows 6 in your whole degree.</li>}
              {low.length > 0 && <li>A D in <b>{low.join(', ')}</b>. Some majors and prerequisites ask for a C, so check if it counts.</li>}
            </ul>
            <p className="fine">Your grades stay on this device and are never part of a shared link.</p>
            <button type="button" className="button-quiet" onClick={onForget}>Forget my grades</button>
          </>
        )}
      </div>
    </div>
  );
}
