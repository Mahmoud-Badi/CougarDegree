'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Brings the page a student is on along to the form */
export function ReportLink() {
  const path = usePathname();
  return <Link href={path === '/report' ? '/report' : `/report?page=${encodeURIComponent(path)}`} prefetch={false}>Report a mistake</Link>;
}
