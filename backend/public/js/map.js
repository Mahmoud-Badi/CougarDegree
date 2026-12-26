import { el, api } from './dom.js';

const SVG = 'http://www.w3.org/2000/svg';

// Works out which courses are open, from the prerequisites of every course
function makeGraph(courses) {
  const byId = new Map(courses.map(c => [c.id, { ...c, corequisites: c.corequisites || [] }]));
  const needs = (id) => [...byId.get(id).prerequisites, ...byId.get(id).corequisites].flat().filter(x => byId.has(x));
  const opens = (id) => [...byId.keys()].filter(other => needs(other).includes(id));

  // follows needs() or opens() all the way, for example everything COSC 4354 depends on
  const follow = (id, next, found = new Set()) => {
    for (const other of next(id)) if (!found.has(other)) follow(other, next, found.add(other));
    return found;
  };
  const level = (id) => Math.max(0, ...needs(id).map(x => level(x) + 1));
  const ready = (id, passed) => byId.get(id).prerequisites.every(x => passed.has(x));
  const canTake = (id, passed) => !passed.has(id) && ready(id, passed)
    && byId.get(id).corequisites.every(x => passed.has(x) || ready(x, passed));

  return { byId, needs, opens, follow, level, canTake };
}

// Places courses in columns by level, then sorts each column to keep the lines short
function makeColumns(graph) {
  const columns = [];
  for (const id of graph.byId.keys()) (columns[graph.level(id)] ||= []).push(id);
  for (let i = 1; i < columns.length; i++) {
    const before = columns.slice(0, i).flat();
    const place = (id) => {
      const spots = graph.needs(id).map(x => columns.find(c => c.includes(x)).indexOf(x) + before.indexOf(x) / 100);
      return spots.reduce((a, b) => a + b, 0) / spots.length;
    };
    columns[i].sort((a, b) => place(a) - place(b));
  }
  return columns;
}

export async function setUpMap({ onUse }) {
  const map = document.getElementById('map');
  const status = document.getElementById('mapStatus');
  const clear = document.getElementById('mapClear');
  const use = document.getElementById('mapUse');

  let graph;
  try {
    graph = makeGraph(await api('map'));
  } catch (error) {
    console.error('Could not load the map:', error);
    status.textContent = 'The map could not load. You can still ask the catalog or plan your degree below.';
    return;
  }

  const passed = new Set();
  const nodes = new Map();
  const lines = [];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  map.append(svg);

  makeColumns(graph).forEach((ids, column) => {
    map.append(el('div', { class: 'map-column', style: { '--column': column } }, ...ids.map(id => {
      const [subject, number] = id.split(' ');
      const node = el('button', { type: 'button', class: 'course', onclick: () => toggle(id) },
        el('span', { class: 'course-code' }, el('span', {}, subject), ' ', number),
        el('span', { class: 'course-name' }, graph.byId.get(id).name));
      node.addEventListener('pointerenter', () => trace(id));
      node.addEventListener('pointerleave', () => trace(null));
      node.addEventListener('focus', () => node.matches(':focus-visible') && trace(id));
      node.addEventListener('blur', () => trace(null));
      nodes.set(id, node);
      return node;
    })));
  });

  for (const id of graph.byId.keys()) {
    for (const from of graph.needs(id)) {
      const path = document.createElementNS(SVG, 'path');
      path.setAttribute('pathLength', '1');
      path.style.setProperty('--column', graph.level(id));
      svg.append(path);
      lines.push({ from, to: id, path });
    }
  }

  function toggle(id) {
    if (passed.has(id)) {
      // without this course, everything that depends on it is not passed either
      [id, ...graph.follow(id, graph.opens)].forEach(x => passed.delete(x));
    } else {
      // to pass this course you must have passed everything before it
      [id, ...graph.follow(id, graph.needs)].forEach(x => passed.add(x));
    }
    update();
  }

  function update() {
    const open = [...nodes.keys()].filter(id => graph.canTake(id, passed));
    for (const [id, node] of nodes) {
      const state = passed.has(id) ? 'passed' : open.includes(id) ? 'open' : 'locked';
      node.dataset.state = state;
      node.setAttribute('aria-pressed', passed.has(id));
      const needs = graph.needs(id);
      node.setAttribute('aria-label', `${id}, ${graph.byId.get(id).name}. ${
        { passed: 'Passed', open: 'You can take this', locked: `Needs ${needs.join(', ')}` }[state]}`);
    }
    for (const { from, to, path } of lines) {
      path.dataset.state = passed.has(from) ? (passed.has(to) ? 'passed' : 'open') : 'locked';
    }
    clear.hidden = use.hidden = passed.size === 0;
    status.textContent = passed.size === 0
      ? 'Solid white courses are open to you now. Select one you have passed.'
      : open.length === 0
        ? 'That is every course on the map.'
        : `You've passed ${passed.size}. You can take ${open.length} now: ${open.join(', ')}.`;
  }

  // Highlights everything a course needs and everything it leads to
  function trace(id) {
    map.classList.toggle('tracing', Boolean(id));
    const before = id ? graph.follow(id, graph.needs) : new Set();
    const after = id ? graph.follow(id, graph.opens) : new Set();
    for (const [other, node] of nodes) node.classList.toggle('on', other === id || before.has(other) || after.has(other));
    for (const { from, to, path } of lines) {
      path.classList.toggle('on', Boolean(id) && (
        (before.has(from) && (to === id || before.has(to))) || (after.has(to) && (from === id || after.has(from)))));
    }
  }

  // Lines follow the real position of each course, so they work in any layout
  function drawLines() {
    // offsets, unlike getBoundingClientRect, ignore any animation that is still running
    const box = (id) => {
      const node = nodes.get(id);
      const left = node.parentElement.offsetLeft + node.offsetLeft;
      const top = node.parentElement.offsetTop + node.offsetTop;
      return { left, top, right: left + node.offsetWidth, bottom: top + node.offsetHeight,
        x: left + node.offsetWidth / 2, y: top + node.offsetHeight / 2 };
    };
    const sideways = getComputedStyle(map).flexDirection === 'row';
    svg.setAttribute('viewBox', `0 0 ${map.clientWidth} ${map.clientHeight}`);
    for (const { from, to, path } of lines) {
      const a = box(from);
      const b = box(to);
      const [ax, ay, bx, by] = sideways ? [a.right, a.y, b.left, b.y] : [a.x, a.bottom, b.x, b.top];
      path.setAttribute('d', sideways
        ? `M${ax} ${ay} C${(ax + bx) / 2} ${ay} ${(ax + bx) / 2} ${by} ${bx} ${by}`
        : `M${ax} ${ay} C${ax} ${(ay + by) / 2} ${bx} ${(ay + by) / 2} ${bx} ${by}`);
    }
  }

  clear.addEventListener('click', () => { passed.clear(); update(); });
  use.addEventListener('click', () => onUse([...passed]));

  update();
  await document.fonts.ready;
  drawLines();
  new ResizeObserver(drawLines).observe(map);
  map.classList.add('ready');
}
