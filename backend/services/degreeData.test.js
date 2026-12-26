const fs = require('fs');
const path = require('path');

const folder = path.join(__dirname, '..', 'degrees');
const degrees = fs.readdirSync(folder)
  .filter(file => file.endsWith('.json') && file !== 'uh_core.json')
  .map(file => ({ file, courses: JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')).courses }));
const cs = Object.fromEntries(degrees.find(d => d.file === 'cosc_bs.json').courses.map(c => [c.id, c]));

// Expected values are from the 2026-2027 UH catalog
test.each([
  ['COSC 2436', ['COSC 1437', 'MATH 2305'], ['MATH 2414']],
  ['COSC 3320', ['COSC 2436', 'MATH 2305'], undefined],
  ['COSC 3340', ['COSC 2436', 'MATH 2305'], undefined],
  ['COSC 3360', ['COSC 2436', 'COSC 2425'], undefined],
  ['COSC 4354', ['COSC 4353'], undefined],
  ['COSC 4355', ['COSC 4353'], undefined],
  ['COSC 4364', ['MATH 2318', 'MATH 3339', 'COSC 2436'], undefined],
  ['COSC 4368', ['COSC 2436'], undefined],
  ['COSC 4370', ['MATH 2318', 'COSC 2436'], undefined]
])('%s matches the catalog', (id, prerequisites, corequisites) => {
  expect(cs[id].prerequisites).toEqual(prerequisites);
  expect(cs[id].corequisites).toEqual(corequisites);
});

test('every CS prerequisite is a course in the CS degree', () => {
  const needed = Object.values(cs).flatMap(c => [...c.prerequisites, ...(c.corequisites || [])]).flat();
  expect(needed.filter(id => !cs[id])).toEqual([]);
});

test('the same course has the same prerequisites in every degree', () => {
  const seen = {};
  const different = [];
  for (const { file, courses } of degrees) {
    for (const { id, name, prerequisites, corequisites } of courses.filter(c => /^(COSC|MATH) /.test(c.id))) {
      const key = `${id} ${name}`; // some files use one code for two different courses
      const rule = JSON.stringify([prerequisites, corequisites]);
      seen[key] = seen[key] || rule;
      if (seen[key] !== rule) different.push(`${key} in ${file}`);
    }
  }
  expect(different).toEqual([]);
});
