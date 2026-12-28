"""Builds the list of classes for the next semesters from the pages schedule_fetch.py saved.

    python3 importer/schedule_fetch.py && python3 importer/schedule.py

Writes backend/public/data/classes.json: per semester and course, every class with its time, professor,
format and seats. Professors get the name they have in professors.json, so their grades can be shown.
"""
import html
import json
import re
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).parent
RAW = HERE / 'raw' / 'schedule'
OUT = HERE.parent / 'backend/public/data'
TERMS = {'2310': 'Spring 2027', '2320': 'Summer 2027'}
FORMATS = {
    'Face-to-Face': 'person', 'Face to Face': 'person', 'Hybrid': 'hybrid', 'Hyflex': 'hyflex', 'Hyflex - On Campus Exams': 'hyflex-exams',
    'Asynchronous Online': 'online', 'Asynchronous - On Campus Exams': 'online-exams',
    'Synchronous Online': 'live', 'Synchronous - On Campus Exams': 'live-exams',
    'Directed Research': 'own', 'Independent Studies': 'own',
}
DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']


def text(markup):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', markup))).strip()


def minutes(clock):
    return (lambda t: t.hour * 60 + t.minute)(datetime.strptime(clock, '%I:%M %p'))


def meeting(times):
    """'MoWe 01:00 PM-02:30 PM' is [days, from, to]. A class with no set time has none."""
    found = re.fullmatch(r'((?:Mo|Tu|We|Th|Fr|Sa|Su)+) (\d\d:\d\d [AP]M)-(\d\d:\d\d [AP]M)', times)
    if not found and re.search(r'[A-Z][a-z] \d', times):
        raise ValueError(f'Cannot read the time {times!r}')
    if not found or found[2] == found[3]:
        return None
    return [''.join(str(DAYS.index(day)) for day in re.findall('..', found[1])), minutes(found[2]), minutes(found[3])]


def dates(span):
    first, last = span.split(' – ')
    end = datetime.strptime(last, '%b %d, %Y')
    begin = datetime.strptime(f'{first}, {end.year}', '%b %d, %Y')
    if begin > end:
        begin = begin.replace(year=end.year - 1)
    return [begin.strftime('%Y-%m-%d'), end.strftime('%Y-%m-%d')]


def plain(word):
    return re.sub(r'[^a-z]', '', word.lower())


class Names:
    """Finds how professors.json writes a name that UH's class list writes as 'Long,Kevin B'."""

    def __init__(self, professors):
        self.by_course = {code: [p['name'] for p in people] for code, people in professors.items()}
        self.everyone = defaultdict(set)
        for people in self.by_course.values():
            for name in people:
                self.everyone[self.key(*self.split(name))].add(name)

    @staticmethod
    def split(name):
        first, _, last = name.partition(' ')
        return last, first

    @staticmethod
    def key(last, first):
        return plain(last), plain(first.split(' ')[0])

    def find(self, listed, code):
        if ',' not in listed:
            return None
        last, first = listed.split(',', 1)
        wanted = self.key(last, first)
        for name in self.by_course.get(code, []):
            if self.key(*self.split(name)) == wanted:
                return name
        known = self.everyone.get(wanted, set())
        return next(iter(known)) if len(known) == 1 else f"{first.split(' ')[0]} {last}".strip()


def read_page(page):
    for card in re.findall(r'<article class="class-card">(.*?)</article>', page, re.S):
        facts = {text(k): text(v) for k, v in re.findall(r'<dt>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>', card, re.S)}
        facts['code'] = text(re.search(r'class-card__code">(.*?)</span>', card, re.S)[1])
        facts['title'] = text(re.search(r'class-card__title">(.*?)</span>', card, re.S)[1])
        # "Open · 87 of 150 seats": the first number is seats taken, since a full class says "100 of 100"
        status, taken, size = re.search(r'(Open|Closed) · (\d+) of (\d+)\s+seats', card).groups()
        facts['seats'] = int(size)
        facts['left'] = max(0, int(size) - int(taken)) if status == 'Open' else 0
        yield facts


def main():
    professors = json.loads((OUT / 'professors.json').read_text())
    courses = json.loads((OUT / 'courses.json').read_text())
    names = Names(professors)
    terms = {term: defaultdict(dict) for term in TERMS.values()}
    usual = {term: Counter() for term in terms}
    report = Counter()
    # the winter mini session belongs to spring, but it starts before anyone can still sign up
    pages = [file for file in sorted(RAW.glob('*.html')) if not file.name.startswith('2310-MIN')]
    for file in pages:
        term = TERMS[file.name[:4]]
        for facts in read_page(file.read_text()):
            report['listed'] += 1
            if facts['Format'] not in FORMATS:
                raise ValueError(f"New format {facts['Format']!r}")
            if facts['Component'] == 'IND' or facts['Location'] not in ('University of Houston', 'UH-Sugar Land', 'UH-Katy', 'UH Katy'):
                report[f"left out, {'own study' if facts['Component'] == 'IND' else 'abroad'}"] += 1
                continue
            span = dates(facts['Dates'])
            if facts['Session'] == '1':
                usual[term][tuple(span)] += 1
            who = [names.find(one, facts['code']) for one in facts['Instructor'].split('; ')]
            entry = {
                'n': facts['Class number'], 'kind': facts['Component'], 'how': FORMATS[facts['Format']],
                'open': facts['left'], 'seats': facts['seats'], 'dates': span,
            }
            if (when := meeting(facts['Days / times'])):
                entry['when'] = when
            if facts['Session'] != '1':
                entry['session'] = facts['Session']
            if who[0]:
                entry['who'] = who[0]
            if facts.get('Building'):
                entry['where'] = facts['Building']
            if facts['Location'] != 'University of Houston':
                entry['campus'] = facts['Location'].replace('UH-', '').replace('UH ', '')
            entry['topic'] = facts['title']
            terms[term][facts['code']][entry['n']] = entry
    # "Selected Topics" classes each have their own subject. Elsewhere the title only repeats the course.
    for by_code in terms.values():
        for code, classes in by_code.items():
            if len({one['topic'] for one in classes.values()}) == 1 and not re.search(r'topic|special|seminar', courses.get(code, {}).get('title', ''), re.I):
                for one in classes.values():
                    del one['topic']
    out = {'checked': datetime.fromtimestamp(min(f.stat().st_mtime for f in pages)).strftime('%Y-%m-%d'), 'terms': {}}
    for term, by_code in terms.items():
        full = list(usual[term].most_common(1)[0][0])
        # nearly every spring class runs all semester, so only the others say when. In summer, all of them do.
        implied = full if term.startswith('Spring') else None
        out['terms'][term] = {'dates': full, 'courses': {code: [
            {k: v for k, v in one.items() if k != 'dates' or v != implied} for one in classes.values()] for code, classes in sorted(by_code.items())}}
        everything = [one for classes in by_code.values() for one in classes.values()]
        graded = {(code, p['name']) for code, people in professors.items() for p in people}
        taught = [(code, one['who']) for code, classes in by_code.items() for one in classes.values() if 'who' in one]
        print(term, len(by_code), 'courses,', len(everything), 'classes,', sum(not one['open'] for one in everything), 'full,',
              len(taught), 'with a professor,', sum(pair in graded for pair in taught), 'of those with grades in the same course,',
              sum(code in courses for code in by_code), 'courses in our catalog')
    print(dict(report))
    (OUT / 'classes.json').write_text(json.dumps(out, separators=(',', ':'), ensure_ascii=False))
    print((OUT / 'classes.json').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
