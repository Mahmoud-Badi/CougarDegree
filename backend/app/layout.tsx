import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import { Analytics } from '@vercel/analytics/next';
import { Logo } from '@/components/Logo';
import { ReportLink } from '@/components/ReportLink';
import { SearchPalette } from '@/components/SearchPalette';
import { ThemeScript } from '@/components/ThemeScript';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { REPO, SITE } from '@/lib/site';
import './globals.css';

const archivo = localFont({
  src: './archivo.woff2',
  variable: '--font-archivo',
  weight: '100 900',
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }]
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: 'CougarDegree: plan your University of Houston degree', template: '%s | CougarDegree' },
  description: "See any UH bachelor's degree as a map of prerequisites, tap the courses you've passed, and plan the semesters you have left. Free, no account.",
  openGraph: { siteName: 'CougarDegree', type: 'website' },
  twitter: { card: 'summary_large_image' },
  appleWebApp: { title: 'CougarDegree', capable: true }
};
export const viewport: Viewport = { themeColor: '#c8102e' };

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={archivo.variable} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head><ThemeScript /></head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <Link className="brand" href="/"><Logo />CougarDegree</Link>
          <nav aria-label="Main">
            <Link href="/#majors">Majors</Link>
            <Link href="/my-grades">My grades</Link>
            <Link href="/ask">Ask</Link>
          </nav>
          <SearchPalette />
          <ThemeSwitch />
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <div>
            <Link className="brand" href="/"><Logo size={30} />CougarDegree</Link>
            <p>A student project, not an official University of Houston site. It can be wrong, so check your plan with your advisor before you register.</p>
          </div>
          <nav aria-label="Footer">
            <ul>
              <li><Link href="/#majors">Majors</Link></li>
              <li><Link href="/my-grades">My grades</Link></li>
              <li><Link href="/ask">Ask the catalog</Link></li>
            </ul>
            <ul>
              <li><Link href="/about">Where the data comes from</Link></li>
              <li><Link href="/about#privacy">Your privacy</Link></li>
              <li><ReportLink /></li>
              <li><a href={REPO}>Source code</a></li>
            </ul>
          </nav>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
