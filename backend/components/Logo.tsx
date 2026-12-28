import { EYES, FACE } from '@/lib/mark';

/** Always next to the name, so it says nothing itself */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg className="logo" viewBox="0 0 64 64" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd" d={FACE} />
      <path className="lids" d={EYES} />
    </svg>
  );
}
