import { professors } from '@/lib/data';

export const dynamic = 'force-static';
export const dynamicParams = false;

const subjects = [...new Set(Object.keys(professors).map(code => code.split(' ')[0]))];
export const generateStaticParams = () => subjects.map(subject => ({ subject: `${subject}.json` }));

// Loaded when someone opens a course on the planner, one subject at a time
export async function GET(_: Request, { params }: RouteContext<'/professors/[subject]'>) {
  const subject = (await params).subject.replace('.json', '');
  return Response.json(Object.fromEntries(Object.entries(professors).filter(([code]) => code.startsWith(`${subject} `))));
}
