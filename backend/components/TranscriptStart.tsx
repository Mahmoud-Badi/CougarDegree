'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { track } from '@vercel/analytics';
import { EXAMPLE_MAJOR } from '@/lib/example';
import { show } from '@/lib/gpa';
import { findMajors, type CourseName, type Major } from '@/lib/majors';
import { fullName, plural } from '@/lib/names';
import { minorsOf, handoff, recordOf, type StudentRecord } from '@/lib/record';
import { guessMajor, semesters } from '@/lib/report';
import { readTranscript } from '@/lib/transcript';
import { OpenCopy } from './Backup';
import { Combobox } from './Combobox';
import { Icon } from './Icon';
import { TranscriptInput } from './TranscriptInput';
import { loadJson } from './useJson';

const STEPS = ['Add your transcript', 'Check your major', 'See where you stand'];

/** From a PDF to a student's own page in two steps */
export function TranscriptStart({ majors }: { majors: Major[] }) {
  const router = useRouter();
  const [record, setRecord] = useState<StudentRecord | null>(null);
  const [major, setMajor] = useState<Major>();
  const [saved, setSaved] = useState<Major>();
  const step = record ? 1 : 0;

  useEffect(() => {
    if (new URLSearchParams(location.search).has('example')) return router.replace(`/major/${EXAMPLE_MAJOR}?view=grades&example=1`);
    try {
      const id = localStorage.getItem('last-plan');
      const kept = JSON.parse(localStorage.getItem('record') ?? 'null');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (id && kept?.attempts?.length > 0) setSaved(majors.find(m => m.id === id));
    } catch { /* private window: nothing kept */ }
  }, [majors, router]);

  async function read(text: string): Promise<boolean> {
    const names = await loadJson<CourseName[]>('/data/search.json');
    const transcript = readTranscript(text, new Set(names.map(([code]) => code)));
    if (transcript.attempts.length === 0) return false;
    let last: string | null = null;
    try { last = localStorage.getItem('last-plan'); } catch { /* private window */ }
    setRecord(recordOf(transcript));
    setMajor(guessMajor(transcript.programs, majors) ?? majors.find(m => m.id === last));
    return true;
  }

  function open(id: string) {
    handoff.record = record!;
    try { localStorage.setItem('record', JSON.stringify(record)); } catch { /* the page still gets it through the handoff */ }
    track('transcript', { degree: id });
    router.push(`/major/${id}?view=grades&from=transcript`);
  }

  const terms = record ? semesters(record.attempts).filter(s => s.term).length : 0;

  return (
    <div className="onboard">
      <ol className="steps">
        {STEPS.map((name, i) => (
          <li key={name} aria-current={i === step ? 'step' : undefined} data-done={i < step || undefined}>
            <span aria-hidden="true">{i < step ? <Icon name="check" /> : i + 1}</span>{name}
          </li>
        ))}
      </ol>
      <AnimatePresence mode="wait" initial={false}>
        {!record ? (
          <motion.section key="add" exit={{ opacity: 0, x: -24 }} transition={{ duration: .18 }}>
            <h1>See how you&apos;re doing</h1>
            <p className="lead">Every class with its grade and professor, how much of your degree is done, and what to take next.</p>
            {saved && <p className="alert">Your grades are already on this device. <Link href={`/major/${saved.id}?view=grades`}>Open my {saved.major} page</Link></p>}
            <TranscriptInput onText={read} />
            <p><Link className="text-button" href={`/major/${EXAMPLE_MAJOR}?view=grades&example=1`}>Try it with a made-up student <Icon name="arrow" /></Link></p>
            <p><OpenCopy /></p>
          </motion.section>
        ) : (
          <motion.section key="major" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .25 }}>
            <h1>{major ? 'Is this your major?' : "What's your major?"}</h1>
            <p className="lead" role="status">Found {record.attempts.length} {record.attempts.length === 1 ? 'class' : 'classes'}{terms > 0 && ` over ${plural(terms, 'semester')}`}{record.gpa !== undefined && ` and a ${show(record.gpa)} GPA`}.{minorsOf(record).length > 0 && ` Your minor is ${minorsOf(record).join(' and ')}.`}</p>
            {major && (
              <div className="found-major">
                <div><b>{major.major}</b><span>{major.degree}{major.track && `, ${major.track}`}, {major.credits} credits</span></div>
                <button type="button" className="button" onClick={() => open(major.id)}>Yes, show my page</button>
              </div>
            )}
            <Combobox<Major> className="field-search" label={major ? 'No, it is another one' : 'Find it'} placeholder="Type your major" find={text => findMajors(majors, text)} keyOf={m => m.id}
              empty="No UH bachelor's degree matches that." onPick={setMajor}>
              {m => <><b>{m.major}</b> {m.degree}{m.track && <small>{m.track}</small>}</>}
            </Combobox>
            <button type="button" className="text-button" onClick={() => setRecord(null)}>Use another file</button>
            <span className="sr-only">{major && fullName(major)}</span>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
