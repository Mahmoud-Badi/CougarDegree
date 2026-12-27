'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Major } from '@/lib/majors';

/** Takes a returning student straight back to their own plan */
export function ContinuePlan({ majors }: { majors: Major[] }) {
  const [major, setMajor] = useState<Major>();
  useEffect(() => {
    try {
      const id = localStorage.getItem('last-plan');
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (id && localStorage.getItem(`plan:${id}`)) setMajor(majors.find(m => m.id === id));
    } catch { /* private window: nothing to continue */ }
  }, [majors]);
  return major && <Link className="button-light continue" href={`/major/${major.id}`}>Continue my {major.major} plan</Link>;
}
