import type { DegreeMap, Node } from './degreeMap';
import type { Courses } from './types';

/** The Texas core at UH: 42 credits in nine areas */
export const CORE = [
  { area: '10', name: 'Communication', credits: 6 },
  { area: '20', name: 'Mathematics', credits: 3 },
  { area: '30', name: 'Life & Physical Sciences', credits: 6 },
  { area: '40', name: 'Language, Philosophy & Culture', credits: 3 },
  { area: '50', name: 'Creative Arts', credits: 3 },
  { area: '60', name: 'American History', credits: 6 },
  { area: '70', name: 'Government', credits: 6 },
  { area: '80', name: 'Social & Behavioral Sciences', credits: 3 },
  { area: '90', name: 'Math Reasoning & Writing in the Disciplines', credits: 6 }
];

export type Area = { area: string; name: string; credits: number; passed: number; rows: Node[] };

const same = (area: string) => area === '81' ? '90' : area;

/**
 * How far each core area is. A row counts in one area only: rows that name an area first, then
 * courses approved for it. The total is what this map gives an area, up to what the core asks.
 */
export function coreProgress(map: DegreeMap, done: ReadonlySet<string>, courses: Courses): Area[] {
  const areas = CORE.map(area => ({ ...area, passed: 0, rows: [] as Node[] }));
  const open = (area: Area) => area.credits - area.rows.reduce((sum, node) => sum + node.credits, 0);
  const put = (node: Node, ids: string[]) => {
    // in the order of the list, so the first math course is Mathematics and the next is Math Reasoning
    const area = areas.filter(a => ids.includes(a.area) && open(a) > 0)[0];
    if (area) area.rows.push(node);
  };
  for (const node of map.nodes) if (node.item.core) put(node, [same(node.item.core)]);
  for (const node of map.nodes) if (!node.item.core) put(node, node.codes.flatMap(code => courses[code]?.core?.map(same) ?? []));
  // some science maps leave the science core as an open row. Passed ones count first, since any of them will do.
  for (const node of map.nodes.toSorted((a, b) => Number(done.has(b.id)) - Number(done.has(a.id)))) if (!node.item.core && /natural science|science lecture/i.test(node.title)) put(node, ['30']);
  return areas.filter(area => area.rows.length > 0).map(area => {
    const credits = Math.min(area.credits, area.credits - open(area));
    return { ...area, credits, passed: Math.min(credits, area.rows.reduce((sum, node) => sum + (done.has(node.id) ? node.credits : 0), 0)) };
  });
}

/** Credits in 3000 and 4000 level courses. Rows without a course count when UH calls them advanced. */
export function advancedCredits(map: DegreeMap, ids: Iterable<string>, used: Record<string, string>): number {
  return [...ids].reduce((sum, id) => {
    const node = map.byId.get(id)!;
    const codes = used[id] ? [used[id]] : node.codes;
    const advanced = codes.length > 0 ? codes.every(code => code.split(' ')[1] >= '3000') : /advanced|upper|[345]\d\d\d|[34]\dXX/i.test(node.title);
    return sum + (advanced ? node.credits : 0);
  }, 0);
}
