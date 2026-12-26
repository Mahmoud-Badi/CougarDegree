import { courses, degrees } from '@/lib/data';
import { previewImage } from '@/lib/previewImage';
import { shapeOf } from '@/lib/shapes';

export { size } from '@/lib/previewImage';
export const contentType = 'image/png';
export const alt = 'A University of Houston degree drawn as a map of prerequisites';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const degree = degrees.find(d => d.id === id)!;
  return previewImage({
    title: degree.major,
    line: `${degree.degree}${degree.track ? `, ${degree.track}` : ''}, ${degree.credits} credits at the University of Houston`,
    shape: shapeOf(degree, courses)
  });
}
