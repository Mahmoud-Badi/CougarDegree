import { courses, degrees } from '@/lib/data';
import { shapeOf } from '@/lib/shapes';

export const dynamic = 'force-static';

// Loaded by the home page so the map can change to any major
export const GET = () => Response.json(Object.fromEntries(degrees.map(degree => [degree.id, shapeOf(degree, courses)])));
