import { el, api, fill, transition } from './dom.js';

const CODE = /^[A-Z]{2,4} \d{4}$/;
const normalize = (code) => code.trim().toUpperCase().replace(/^([A-Z]{2,4})\s*-?\s*(\d{4})$/, '$1 $2');
const listCourses = (text) => [...new Set(text.split(/[,;\n]+/).map(normalize).filter(Boolean))];

// The next eight fall and spring semesters
function upcomingSemesters(today = new Date()) {
  let year = today.getFullYear();
  let season = 'Fall';
  if (today.getMonth() === 0) season = 'Spring';
  else if (today.getMonth() > 7) { season = 'Spring'; year++; }
  return Array.from({ length: 8 }, () => {
    const name = `${season} ${year}`;
    if (season === 'Fall') { season = 'Spring'; year++; } else season = 'Fall';
    return name;
  });
}

function kindOf(course) {
  if (course.code === 'Elective' || /elective|sequence/i.test(course.type)) return 'elective';
  return course.type === 'Core' ? 'core' : 'major';
}

export function setUpPlanner() {
  const form = document.getElementById('planForm');
  const major = document.getElementById('major');
  const start = document.getElementById('start');
  const passed = document.getElementById('passed');
  const passedError = document.getElementById('passedError');
  const button = document.getElementById('planButton');
  const result = document.getElementById('planResult');

  start.append(...upcomingSemesters().map(name => el('option', {}, name)));
  api('majors')
    .then(majors => major.append(...majors.sort((a, b) => a.localeCompare(b)).map(name => el('option', {}, name))))
    .catch(error => {
      console.error('Could not load majors:', error);
      passedError.textContent = 'The list of majors could not load. Please refresh the page.';
    });

  passed.addEventListener('input', () => { passedError.textContent = ''; });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const courses = listCourses(passed.value);
    const unclear = courses.filter(code => !CODE.test(code));
    if (unclear.length) {
      passedError.textContent = `Can't read "${unclear.join('", "')}". Write course codes like MATH 2413, separated by commas.`;
      passed.focus();
      return;
    }
    passed.value = courses.join(', ');

    button.disabled = true;
    showLoading();
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      const plan = await api('degree-plan', { major: major.value, startSemester: start.value, currentCourses: courses });
      transition(() => showPlan(plan));
    } catch (error) {
      console.error('Planning failed:', error);
      result.replaceChildren(el('p', { class: 'notice' }, 'The plan could not be made right now. Please try again in a minute.'));
    }
    button.disabled = false;
  });

  function showLoading() {
    result.replaceChildren(
      el('p', { class: 'working' }, 'Arranging your courses. This usually takes 5 to 20 seconds.'),
      el('div', { class: 'semesters loading', 'aria-hidden': 'true' },
        ...Array.from({ length: 8 }, (_, i) => el('div', { class: 'semester', style: { '--i': i } },
          ...[4, 3, 3, 3, 2].map(credits => el('div', { class: 'block', style: { '--credits': credits } })))))
    );
  }

  function showPlan({ degreePlan, credits, warnings }) {
    const semesters = degreePlan.semesters;
    const all = semesters.flatMap(s => s.courses);
    const total = (kind) => all.filter(c => kindOf(c) === kind).reduce((sum, c) => sum + c.credits, 0);
    const parts = [
      ['done', 'already passed', credits.completed],
      ['major', 'major', total('major')],
      ['core', 'core', total('core')],
      ['elective', 'electives', total('elective')]
    ].filter(([, , amount]) => amount > 0);

    fill(result,
      el('div', { class: 'plan-head' },
        el('h3', {}, degreePlan.major),
        el('p', {}, `${credits.completed + credits.planned} credits over ${semesters.length} ${semesters.length === 1 ? 'semester' : 'semesters'}. The degree needs ${credits.required}.`),
        el('button', { type: 'button', class: 'button-quiet print', onclick: () => window.print() }, 'Print or save as PDF')),
      el('div', { class: 'credit-bar', 'aria-hidden': 'true' },
        ...parts.map(([kind, , amount]) => el('span', { class: kind, style: { '--credits': amount } }))),
      el('ul', { class: 'credit-key' }, ...parts.map(([kind, label, amount]) =>
        el('li', { class: kind }, el('strong', {}, String(amount)), ` ${label}`))),
      warnings.length ? el('div', { class: 'notice' },
        el('p', {}, 'Check these with your advisor:'),
        el('ul', {}, ...warnings.map(warning => el('li', {}, warning)))) : null,
      el('ol', { class: 'semesters' }, ...semesters.map((semester, i) =>
        el('li', { class: 'semester', style: { '--i': i, 'view-transition-name': `semester-${i}` } },
          el('h4', {}, semester.semesterName, el('span', {}, `${semester.totalCredits} credits`)),
          ...semester.courses.map(course => block(course))))),
      el('p', { class: 'plan-note' }, 'Select a core block to see the approved courses. Computer science and math prerequisites were checked against the 2026-2027 catalog. Other majors were not, and electives may need to be advanced courses.')
    );
    result.focus({ preventScroll: true });
  }

  function block(course) {
    const style = { '--credits': course.credits };
    if (course.placeholder) {
      const content = [el('span', { class: 'block-code' }, course.code), el('span', { class: 'block-name' }, course.name)];
      return course.area
        ? el('button', { type: 'button', class: 'block core open-slot', style, onclick: () => showCore(course) }, ...content)
        : el('div', { class: 'block elective open-slot', style }, ...content);
    }
    const needs = [...course.prerequisites, ...course.corequisites].flat();
    const node = el('div', { class: `block ${kindOf(course)}`, style, tabIndex: 0, 'data-code': course.code },
      el('span', { class: 'block-code' }, course.code),
      el('span', { class: 'block-name' }, course.name),
      needs.length ? el('span', { class: 'block-needs' }, `Needs ${needsText(course)}`) : null);
    const mark = (on) => {
      node.closest('.semesters').classList.toggle('tracing', on && needs.length > 0);
      node.classList.toggle('on', on);
      needs.forEach(code => result.querySelector(`[data-code="${code}"]`)?.classList.toggle('on', on));
    };
    ['pointerenter', 'focus'].forEach(name => node.addEventListener(name, () => mark(true)));
    ['pointerleave', 'blur'].forEach(name => node.addEventListener(name, () => mark(false)));
    return node;
  }

  function needsText(course) {
    const write = (list) => list.map(x => [].concat(x).join(' or ')).join(', ');
    return [write(course.prerequisites), course.corequisites.length ? `${write(course.corequisites)} (same semester is fine)` : '']
      .filter(Boolean).join(', ');
  }

  let coreCourses;
  async function showCore({ area, name }) {
    const dialog = document.getElementById('coreDialog');
    const list = document.getElementById('coreList');
    document.getElementById('coreTitle').textContent = name;
    list.replaceChildren(el('li', {}, 'Loading'));
    dialog.showModal();
    try {
      coreCourses ||= await api('core');
      list.replaceChildren(...coreCourses[area].map(c => el('li', {}, el('strong', {}, c.code), ` ${c.title}`)));
    } catch (error) {
      console.error('Could not load core courses:', error);
      list.replaceChildren(el('li', {}, 'The list could not load. Please try again.'));
    }
  }

  return {
    // called by the map: copy the passed courses into the form
    useCourses(codes) {
      passed.value = [...new Set([...listCourses(passed.value), ...codes])].join(', ');
      major.value = 'B.S. in Computer Science';
      document.getElementById('plan').scrollIntoView({ behavior: 'smooth' });
      button.focus({ preventScroll: true });
    }
  };
}
