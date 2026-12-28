'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { findMajors, type Major } from '@/lib/majors';
import type { Shape } from '@/lib/shapes';
import { Combobox } from './Combobox';
import { ContinuePlan } from './ContinuePlan';
import { HeroMap } from './HeroMap';
import { Icon } from './Icon';
import { useJson } from './useJson';

type Props = { majors: Major[]; tour: { id: string; shape: Shape }[] };

export function Hero({ majors, tour }: Props) {
  const router = useRouter();
  const [stop, setStop] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shapes, loadShapes] = useJson<Record<string, Shape>>('/shapes.json');

  // Until someone types, the map tours a few majors
  useEffect(() => {
    if (busy || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => { if (!document.hidden) setStop(old => (old + 1) % tour.length); }, 4200);
    return () => clearInterval(timer);
  }, [busy, tour.length]);

  const shown = picked && shapes?.[picked] ? { id: picked, shape: shapes[picked] } : tour[stop];
  const major = majors.find(m => m.id === shown.id)!;

  return (
    <section className="hero" aria-labelledby="hero-title">
      <h1 id="hero-title">Know what you can take next.</h1>
      <div className="hero-ask">
        <Combobox<Major> label="What's your major?" placeholder="Type your major" openOnFocus
          find={text => findMajors(majors, text)} keyOf={m => m.id} empty="No UH bachelor's degree matches that."
          onFocus={() => { setBusy(true); loadShapes(); }}
          onActive={m => { if (m) setPicked(m.id); }}
          onPick={m => { setPicked(m.id); router.push(`/major/${m.id}`); }}>
          {m => <><b>{m.major}</b> {m.degree}{m.track && <small>{m.track}</small>}</>}
        </Combobox>
        <div>
          <p>See what you can take next, how hard it was for past students and who taught it. Then build next semester&apos;s schedule from UH&apos;s real classes. Free, no account.</p>
          <Link className="button-light" href="/my-grades"><Icon name="upload" /> Start with my transcript</Link>
        </div>
      </div>
      <HeroMap id={shown.id} shape={shown.shape} />
      <div className="hero-foot">
        <button type="button" className="hero-caption" onClick={() => router.push(`/major/${major.id}`)}>
          <span key={major.id}>{major.major}, {major.degree}</span> Open this map
        </button>
        <ContinuePlan majors={majors} />
      </div>
    </section>
  );
}
