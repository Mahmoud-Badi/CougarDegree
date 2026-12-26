import { courses, degrees } from '@/lib/data';
import { previewImage } from '@/lib/previewImage';
import { shapeOf } from '@/lib/shapes';

export { size } from '@/lib/previewImage';
export const contentType = 'image/png';
export const alt = 'CougarDegree: know what you can take next';

export default function Image() {
  const degree = degrees.find(d => d.id === 'computer-science-bs')!;
  return previewImage({ title: 'Know what you can take next.', line: `${degrees.length} UH degree maps, free, no account`, shape: shapeOf(degree, courses) });
}
