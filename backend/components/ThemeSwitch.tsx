'use client';
import { Icon } from './Icon';

/** Light or dark. It starts with what the device uses. */
export function ThemeSwitch() {
  const turn = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* private window */ }
  };
  return <button type="button" className="icon-button theme-switch" aria-label="Switch between light and dark" onClick={turn}><Icon name="moon" /><Icon name="sun" /></button>;
}
