import type { StudentRecord } from './record';
import { upgrade, type PlanState } from './planState';

/** A copy of everything the site keeps in this browser, to save as a file */
export type Backup = { app: 'cougardegree'; saved: string; last?: string; record?: StudentRecord; plans: Record<string, Partial<PlanState>> };

type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTexts = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string');
const parse = (text: string | null): unknown => { try { return JSON.parse(text ?? 'null'); } catch { return null; } };

/** One check for each part of a plan. A part that is missing or odd is left out, and the planner uses its default. */
const PARTS: { [Key in keyof PlanState]: (value: unknown) => boolean } = {
  done: isTexts, extra: isTexts, added: isTexts, ticked: isTexts,
  used: value => isObject(value) && isTexts(Object.values(value)),
  moves: value => isObject(value) && isTexts(Object.values(value)),
  profs: value => isObject(value) && isTexts(Object.values(value)),
  classes: value => isObject(value) && Object.values(value).every(isTexts),
  choices: value => isObject(value) && Object.values(value).every(Number.isInteger),
  minors: isTexts,
  own: value => isObject(value) && Object.values(value).every(list => isObject(list) && Number.isInteger(list.hours) && isTexts(list.codes)),
  second: value => value === null || typeof value === 'string',
  start: value => isObject(value) && /^(Spring|Summer|Fall)$/.test(String(value.season)) && Number.isInteger(value.year),
  limit: Number.isInteger,
  summers: value => typeof value === 'boolean',
  spread: value => typeof value === 'boolean'
};

const partsOf = (value: Record<string, unknown>) => Object.entries(PARTS).flatMap(([key, fits]) => fits(value[key]) ? [[key, value[key]]] : []);
const planOf = (value: unknown): Partial<PlanState> | null => !isObject(value) || !isTexts(value.done) ? null
  : Object.fromEntries(partsOf(upgrade(value)));

function recordFrom(value: unknown): StudentRecord | undefined {
  if (!isObject(value) || !Array.isArray(value.attempts)) return undefined;
  const fits = value.attempts.every(a => isObject(a) && typeof a.code === 'string' && Number.isFinite(a.credits) && typeof a.transfer === 'boolean'
    && ['passed', 'taking', 'failed', 'dropped'].includes(String(a.status)) && [a.grade, a.term, a.title].every(text => text === undefined || typeof text === 'string')
    && [a.instructors, a.core].every(list => list === undefined || isTexts(list)));
  const numbers = ['gpa', 'hours', 'printed', 'printedHours', 'drops', 'target'].every(key => value[key] === undefined || Number.isFinite(value[key]));
  const names = value.professors === undefined || isObject(value.professors) && isTexts(Object.values(value.professors));
  const programs = [value.minors, value.plans].every(list => list === undefined || isTexts(list));
  return fits && numbers && names && programs && (value.minor === undefined || typeof value.minor === 'string') ? value as StudentRecord : undefined;
}

export function makeBackup(store: Store, now: Date): Backup {
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i)!);
  const plans = Object.fromEntries(keys.filter(key => key.startsWith('plan:')).flatMap(key => {
    const plan = planOf(parse(store.getItem(key)));
    return plan ? [[key.slice(5), plan]] : [];
  }));
  return { app: 'cougardegree', saved: now.toISOString(), last: store.getItem('last-plan') ?? undefined, record: recordFrom(parse(store.getItem('record'))), plans };
}

/** Reads a saved copy. Null when the file is something else. */
export function readBackup(text: string, majors: ReadonlySet<string>): Backup | null {
  const data = parse(text);
  if (!isObject(data) || data.app !== 'cougardegree' || !isObject(data.plans)) return null;
  const plans = Object.fromEntries(Object.entries(data.plans).flatMap(([id, value]) => {
    const plan = majors.has(id) ? planOf(value) : null;
    return plan ? [[id, plan]] : [];
  }));
  const last = typeof data.last === 'string' && data.last in plans ? data.last : Object.keys(plans)[0];
  const record = recordFrom(data.record);
  return last || record ? { app: 'cougardegree', saved: String(data.saved), last, record, plans } : null;
}

export function restore(store: Store, { plans, record, last }: Backup) {
  for (const [id, plan] of Object.entries(plans)) store.setItem(`plan:${id}`, JSON.stringify(plan));
  if (record) store.setItem('record', JSON.stringify(record));
  if (last) store.setItem('last-plan', last);
}
