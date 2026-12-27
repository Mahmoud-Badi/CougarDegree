import { taught } from '@/lib/data';

export const dynamic = 'force-static';
export const dynamicParams = false;

const subjects = [...new Set(Object.keys(taught).map(code => code.split(' ')[0]))];
export const generateStaticParams = () => subjects.map(subject => ({ subject: `${subject}.json` }));

// Who taught a course in which semester, loaded for the subjects on a transcript
export async function GET(_: Request, { params }: RouteContext<'/taught/[subject]'>) {
  const subject = (await params).subject.replace('.json', '');
  return Response.json(Object.fromEntries(Object.entries(taught).filter(([code]) => code.startsWith(`${subject} `))));
}
