'use client';
import { useState } from 'react';
import { CAPSTONE_PAGE, isCapstone, routesFor, routeState, spentOn, type Route } from '@/lib/capstone';
import type { DegreeMap, Node } from '@/lib/degreeMap';
import type { GradesByCourse } from '@/lib/grades';
import { fillRules, forMinor, type Minor, type OwnList } from '@/lib/minors';
import { plural } from '@/lib/names';
import type { PlanState } from '@/lib/planState';
import type { Courses, Degree } from '@/lib/types';
import { ChosenMinor, MinorSearch } from './MinorPicker';
import { OwnListForm } from './OwnListForm';
import { waitingIn } from '@/lib/second';
import { SecondMajor } from './SecondMajor';

export type ProgramActions = {
  onMinor: (id: string, on: boolean) => void;
  onOwn: (id: string, list: OwnList) => void;
  onSecond: (id: string | null) => void;
  onRoute: (route: Route, on: boolean) => void;
  /** Puts courses in the plan */
  onAdd: (codes: string[]) => void;
  /** Takes a planned course out of the plan. Missing when the degree itself asks for it. */
  onRemove: (code: string) => (() => void) | undefined;
  onDegrees: () => void;
};
type Props = ProgramActions & {
  degree: Degree;
  map: DegreeMap;
  state: PlanState;
  minors: Minor[];
  degrees: Degree[] | null;
  passed: string[];
  planned: string[];
  courses: Courses;
  grades: GradesByCourse;
};

const creditsOf = (nodes: Node[]) => nodes.reduce((sum, node) => sum + node.credits, 0);

/** What a student adds to their major: minors, a second major, and the capstone those can cover */
export function Programs(props: Props) {
  const { degree, map, state, minors, passed, planned, courses, grades } = props;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const chosen = state.minors.flatMap(id => minors.find(minor => minor.id === id) ?? []);
  const kept = map.nodes.filter(forMinor);
  const wanted = Math.max(0, ...kept.map(node => Number(node.title.match(/\bminor (\d)\b/i)?.[1] ?? 1)));
  const beyond = creditsOf(map.nodes.filter(node => node.item.added));
  const uses = chosen.filter(minor => minor.rules).flatMap(minor => fillRules(minor, passed, planned, courses).flatMap(part => part.uses.map(use => use.code)));
  const twice = [...new Set(uses.filter((code, i) => uses.indexOf(code) !== i))];
  const pick = (id: string) => { setAdding(false); props.onMinor(id, true); };

  return (
    <div className="programs">
      {map.nodes.some(isCapstone) && <Capstone {...props} chosen={chosen} />}

      {chosen.map(minor => (
        <div className="program" key={minor.id}>
          {minor.rules && editing !== minor.id ? (
            <ChosenMinor chosen={minor} passed={passed} planned={planned} courses={courses} grades={grades} onAdd={props.onAdd} onCourse={props.onRemove}
              onRemove={() => props.onMinor(minor.id, false)} onEdit={minor.own ? () => setEditing(minor.id) : undefined} />
          ) : (
            <>
              <div className="minor-head"><h3>{minor.name}</h3><button type="button" className="link" onClick={() => { setEditing(null); props.onMinor(minor.id, false); }}>Remove</button></div>
              <OwnListForm minor={minor} list={state.own[minor.id]} courses={courses} onSave={list => { setEditing(null); props.onOwn(minor.id, list); }} onCancel={minor.own ? () => setEditing(null) : undefined} />
            </>
          )}
        </div>
      ))}
      <div className="program">
        {twice.length > 0 && <p className="fine">{twice.slice(0, 4).join(', ')}{twice.length > 4 && ` and ${twice.length - 4} more`} {twice.length > 1 ? 'count' : 'counts'} in two of your minors here. Some departments don&apos;t allow that, so ask.</p>}
        {chosen.length === 0 || adding ? (
          <>
            <div className="minor-head"><h3>{chosen.length === 0 ? 'Minor' : 'Another minor'}</h3>{adding && chosen.length > 0 && <button type="button" className="link" onClick={() => setAdding(false)}>Never mind</button>}</div>
            {kept.length > 0 && <p><b>Your degree map sets aside {creditsOf(kept)} credits for {wanted > 1 ? `${wanted} minors` : 'a minor'}.</b></p>}
            <MinorSearch minors={minors.filter(minor => !state.minors.includes(minor.id))} degree={degree} passed={passed} planned={planned} courses={courses} onPick={pick} />
          </>
        ) : <button type="button" className="button-quiet" onClick={() => setAdding(true)}>{wanted > chosen.length ? `Add minor ${chosen.length + 1} of ${wanted}` : 'Add another minor'}</button>}
      </div>

      <div className="program">
        <SecondMajor degree={degree} second={state.second} degrees={props.degrees} onLoad={props.onDegrees} codes={[...passed, ...planned]} waiting={waitingIn(map, state.used)} courses={courses} grades={grades}
          onPick={props.onSecond} onAdd={props.onAdd} />
      </div>

      {beyond > 0 && <p className="program-total"><b>{plural(beyond, 'credit')} on top of the {degree.credits} your degree needs.</b> {beyond > 30 ? 'Texas residents can pay a higher rate past 30 extra, so ask about it first.' : 'Everything else fits in rows your degree already has.'}</p>}
    </div>
  );
}

function Capstone({ degree, map, state, courses, chosen, onRoute }: Props & { chosen: Minor[] }) {
  const routes = routesFor(degree, courses).map(route => ({ route, status: routeState(route, map, state), spent: spentOn(route, map, state) }));
  const active = routes.find(({ status }) => status);
  const by = active ? active.route.name.toLowerCase() : chosen.length > 0 ? `${chosen[0].name} minor` : state.second ? 'second major' : null;
  const list = (
    <ul className="routes">
      {routes.map(({ route, status, spent }) => {
        const names = route.codes.map(code => <span key={code}><b>{code}</b> {courses[code].title}</span>);
        return (
          <li key={route.id} data-on={status || undefined}>
            <div><h4>{route.name}</h4>{names}{route.note && <small>{route.note}</small>}{!status && spent && <small>{spent} already fills a required row of your degree, and UH counts it once.</small>}</div>
            {status === 'passed' ? <em>Passed</em> : status ? <button type="button" className="button-quiet" onClick={() => onRoute(route, false)}>Take out</button>
              : !spent && <button type="button" className="button-quiet" aria-label={`Put the ${route.name.toLowerCase()} in my plan`} onClick={() => onRoute(route, true)}>Add</button>}
          </li>
        );
      })}
    </ul>
  );
  return (
    <div className="program capstone">
      <h3>Capstone</h3>
      {by ? <p role="status"><b>Your {by} covers it{active?.status !== 'passed' && ' once you finish it'}.</b> It takes at least a year, so don&apos;t leave it for the end.</p>
        : <p><b>Every science and math major needs one, and yours isn&apos;t picked yet.</b> A minor or a second major counts, and both are below. So do two senior courses in your department.</p>}
      {routes.length > 0 && <details className="fold-out" open={active ? true : undefined}><summary>{by && !active ? 'Do it with courses instead' : 'Do it with courses'}</summary>{list}</details>}
      <p className="fine">{degree.major === 'Computer Science' && 'These courses then don\'t count as COSC advanced electives. A minor can share courses with your major. '}From <a href={CAPSTONE_PAGE}>UH&apos;s capstone page</a>, where teachHOUSTON counts too.</p>
    </div>
  );
}
