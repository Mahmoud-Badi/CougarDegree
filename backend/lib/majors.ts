import type { Degree } from './types';

export type Major = Pick<Degree, 'id' | 'degree' | 'major' | 'track' | 'college' | 'credits'>;

// What students call their major when it is not the first letters of a word in its name
const NICKNAMES: Record<string, string[]> = {
  'Computer Science': ['cs', 'compsci', 'comp sci', 'cosc'],
  'Computer Information Systems': ['cis'],
  'Management Information Systems': ['mis'],
  'Mechanical Engineering': ['mece', 'mech e', 'meche', 'me'],
  'Electrical Engineering': ['ee', 'ece'],
  'Computer Engineering': ['ce', 'cpe', 'ece'],
  'Chemical Engineering': ['cheme', 'chem e'],
  'Civil Engineering': ['cive'],
  'Biomedical Engineering': ['bme'],
  'Industrial Engineering': ['ie', 'inde'],
  'Petroleum Engineering': ['petr'],
  'Political Science': ['polisci', 'poli sci'],
  'Biochemical & Biophysical Sciences': ['biochem', 'biochemistry', 'bchs'],
  'Kinesiology': ['kin', 'sports'],
  'Teaching & Learning': ['education', 'teacher'],
  'Human Development & Family Sciences': ['hdfs'],
  'Global Hospitality Leadership': ['hotel', 'hrm', 'hilton'],
  'Supply Chain Management': ['scm']
};

const words = (text: string) => text.toLowerCase().replace(/[.']/g, '').split(/[^a-z0-9]+/).filter(Boolean);

/** Every word typed has to start a word of the name. Names that start with the text come first. */
export function findMajors<T extends Major>(majors: T[], text: string): T[] {
  const typed = words(text);
  if (typed.length === 0) return majors;
  const query = typed.join(' ');
  const score = (m: Major) => {
    const name = words(m.major);
    if ((NICKNAMES[m.major] ?? []).includes(query)) return 4;
    const all = [...name, ...words(m.track), ...words(m.degree), ...(NICKNAMES[m.major] ?? []).flatMap(words)];
    if (typed.every(word => all.some(other => other.startsWith(word)))) return name.join(' ').startsWith(query) ? 3 : 2;
    return typed.every(word => [...all, ...words(m.college)].some(other => other.startsWith(word))) ? 1 : 0;
  };
  return majors.map(m => ({ m, s: score(m) })).filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || a.m.major.length + a.m.track.length - b.m.major.length - b.m.track.length).map(x => x.m);
}

export type CourseName = [code: string, title: string];

/** Finds courses by code ("cosc13") or by the words in their title */
export function findCourses(list: CourseName[], text: string, max = 8): CourseName[] {
  const compact = text.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!compact) return [];
  const byCode = list.filter(([code]) => code.toLowerCase().replace(' ', '').startsWith(compact));
  if (byCode.length >= max) return byCode.slice(0, max);
  const typed = words(text);
  const byTitle = list.filter(([code, title]) =>
    !byCode.some(([other]) => other === code) && typed.every(word => words(title).some(other => other.startsWith(word))));
  return [...byCode, ...byTitle].slice(0, max);
}
