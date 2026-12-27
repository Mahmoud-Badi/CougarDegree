'use client';

const CODE = `try{var t=localStorage.getItem('theme')}catch(e){}document.documentElement.dataset.theme=t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')`;

/** Runs in the page from the server, before the first paint, so a dark page never flashes white. React never runs it again. */
export function ThemeScript() {
  return <script type={typeof window === 'undefined' ? undefined : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: CODE }} />;
}
