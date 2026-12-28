import { classes } from '@/lib/data';
import type { ClassFile, Offered } from '@/lib/classes';

export const dynamic = 'force-static';
export const dynamicParams = false;

const terms = Object.entries(classes.terms);
const subjects = [...new Set(terms.flatMap(([, term]) => Object.keys(term.courses).map(code => code.split(' ')[0])))];
export const generateStaticParams = () => ['offered', ...subjects].map(name => ({ file: `${name}.json` }));

// UH's class list, one subject at a time, and a short file that only says what is offered
export async function GET(_: Request, { params }: RouteContext<'/classes/[file]'>) {
  const name = (await params).file.replace('.json', '');
  if (name === 'offered') return Response.json({
    checked: classes.checked,
    terms: Object.fromEntries(terms.map(([term, { courses }]) => [term, Object.fromEntries(Object.entries(courses).map(([code, list]) => [code, [list.length, list.filter(one => one.open > 0).length]]))]))
  } satisfies Offered);
  return Response.json({
    checked: classes.checked,
    terms: Object.fromEntries(terms.map(([term, { dates, courses }]) => [term, { dates, courses: Object.fromEntries(Object.entries(courses).filter(([code]) => code.startsWith(`${name} `))) }]))
  } satisfies ClassFile);
}
