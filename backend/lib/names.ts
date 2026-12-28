import type { Node } from './degreeMap';
import type { When } from './schedule';
import type { Degree } from './types';

export const courseUrl = (code: string) => `/course/${code.toLowerCase().replace(' ', '-')}`;
export const codeFromUrl = (slug: string) => slug.toUpperCase().replace('-', ' ');
export const termName = ({ season, year }: When) => `${season} ${year}`;
export const fullName = (d: Pick<Degree, 'major' | 'degree' | 'track'>) => `${d.major}, ${d.degree}${d.track ? ` (${d.track})` : ''}`;
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : word.endsWith('ss') ? 'es' : 's'}`;

/** What a card says on top: the picked courses, or the choice a row offers */
export function rowLabel(node: Node, choice?: number): string {
  const options = node.item.options;
  if (!options) return '';
  if (options.length === 1 || choice !== undefined) return node.codes.join(' + ');
  // the option the plan uses comes first
  const first = node.codes.join(' + ');
  const others = options.filter(codes => codes.join() !== node.codes.join());
  if (others.length > 1) return `${first} or ${others.length} others`;
  const [subject] = first.split(' ');
  return `${first} or ${others[0].map(code => code.replace(`${subject} `, '')).join(' + ')}`;
}
