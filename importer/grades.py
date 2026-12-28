"""Builds the grade data from the grade records UH releases through public records requests.

    sh fetch.sh && python build.py && python grades.py

Writes to backend/public/data: grades.json (one entry per course), professors.json (per course, who
taught it and how their students did) and taught.json (per course and semester, only the names).
Uses the last five school years, and shows no grades of a group of fewer than 20.
"""
import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
RECORDS = HERE / "raw/publicdata/documents/edu.uh.grade_distribution"
OUT = HERE.parent / "backend/public/data"
SEASONS = ["Spring", "Summer", "Fall"]
FIRST = (2021, 2)  # Fall 2021
SMALLEST = 20
LETTERS = {"A": 4, "B": 3, "C": 2, "D": 1, "F": 0}


def term_key(term):
    season, year = term.split()
    return int(year), SEASONS.index(season)


def number(row, *names):
    return next((int(float(row[n])) for n in names if row.get(n)), 0)


def read_records():
    """One dict per class section. Later files repeat nothing, but a section with two instructors has two rows."""
    seen = set()
    for path in sorted(RECORDS.glob("*")):
        if not re.match(r"Grade Distribution|IR\d+", path.name):
            continue
        with open(path, encoding="utf-8-sig", errors="replace") as file:
            for row in csv.DictReader(file):
                term = term_key(row["TERM"])
                key = (term, row["SUBJECT"], row["CATALOG NBR"], row["CLASS SECTION"], row["INSTR LAST NAME"], row["INSTR FIRST NAME"])
                if term < FIRST or key in seen:
                    continue
                seen.add(key)
                grades = [number(row, letter) for letter in LETTERS]
                yield {
                    "term": term, "code": f"{row['SUBJECT'].strip()} {row['CATALOG NBR'].strip()}", "section": key[:4],
                    "last": row["INSTR LAST NAME"].strip(), "first": row["INSTR FIRST NAME"].strip().replace(".", ""),
                    "counts": grades + [number(row, "TOTAL DROPPED")], "points": points(grades, float(row["AVG GPA"] or 0)),
                }


def points(grades, average):
    """Grade points of a section. UH's average knows about plus and minus grades, the letters do not.
    In some sections UH counted a "satisfactory" as zero, which moves the average too far to be plus or minus."""
    from_letters = sum(value * count for value, count in zip(LETTERS.values(), grades))
    graded = sum(grades)
    return average * graded if graded and abs(from_letters / graded - average) <= 0.34 else from_letters


def add_up(rows):
    counts = [sum(column) for column in zip(*(r["counts"] for r in rows))]
    graded = sum(counts[:5])
    return None if graded < SMALLEST else {"gpa": round(sum(r["points"] for r in rows) / graded, 2), "counts": counts}


def same_person(a, b):
    """ "Karl" and "Karl M" are one person, "Daniel R" and "Daniel J" are two."""
    a, b = a.lower().split(), b.lower().split()
    return a[:1] == b[:1] and all(x.startswith(y) or y.startswith(x) for x, y in zip(a[1:], b[1:]))


def group_people(rows):
    """The rows of one course, one list per professor"""
    people = []
    for row in sorted(rows, key=lambda r: -len(r["first"])):
        person = next((p for p in people if p[0]["last"].lower() == row["last"].lower() and same_person(p[0]["first"], row["first"])), None)
        if person:
            person.append(row)
        else:
            people.append([row])
    return people


def names_of(people):
    """First and last name. Two people who share those keep their middle names."""
    full = [f"{p[0]['first']} {p[0]['last']}".strip() for p in people]
    short = [f"{(p[0]['first'].split() or [''])[0]} {p[0]['last']}".strip() for p in people]
    shared = {name for name, n in Counter(short).items() if n > 1}
    return [f if s in shared else s for f, s in zip(full, short)]


def by_term(rows):
    """{"Fall 2024": ["Jaspal Subhlok"]}, newest semester first"""
    people = group_people(rows)
    terms = defaultdict(set)
    for name, person in zip(names_of(people), people):
        for row in person:
            if name:
                terms[row["term"]].add(name)
    return {f"{SEASONS[season]} {year}": sorted(terms[year, season], key=lambda n: (n.split()[-1], n)) for year, season in sorted(terms, reverse=True)}


def by_professor(rows):
    people = group_people(rows)
    names = {id(person): name for name, person in zip(names_of(people), people)}
    result = []
    for person in people:
        if total := add_up(person):
            year, season = max(r["term"] for r in person)
            result.append({"name": names[id(person)], "last": f"{SEASONS[season]} {year}", **total})
    return sorted(result, key=lambda p: (-term_key(p["last"])[0], -term_key(p["last"])[1], -sum(p["counts"])))


def when_offered(terms):
    """Seasons a course keeps to. Only said when five years of records agree."""
    fall, spring, summer = (len({y for y, s in terms if s == i}) for i in (2, 0, 1))
    facts = {}
    if fall >= 3 and spring == 0:
        facts["only"] = "Fall"
    if spring >= 3 and fall == 0:
        facts["only"] = "Spring"
    if summer >= 2:  # the records hold three summers: 2022 to 2024
        facts["summer"] = True
    return facts


def main():
    courses = json.loads((OUT / "courses.json").read_text())
    degrees = json.loads((OUT / "degrees.json").read_text())
    rows_of, terms = defaultdict(list), Counter()
    for row in read_records():
        terms[row["term"]] += 1
        if row["code"] in courses:
            rows_of[row["code"]].append(row)

    grades, professors, taught = {}, {}, {}
    for code, rows in sorted(rows_of.items()):
        # a section taught by two people is listed twice, with the same grades
        sections = {}
        for row in rows:
            sections.setdefault((row["section"], tuple(row["counts"])), row)
        entry = {**(add_up(sections.values()) or {}), **when_offered({r["term"] for r in rows})}
        if entry:
            year, season = max(r["term"] for r in rows)
            grades[code] = {**entry, "last": f"{SEASONS[season]} {year}"}
        if people := by_professor(rows):
            professors[code] = people
        if names := by_term(rows):
            taught[code] = names

    write = lambda name, data: (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    write("grades.json", grades)
    write("professors.json", professors)
    write("taught.json", taught)

    order = sorted(terms)
    print("Sections:", ", ".join(f"{SEASONS[s]} {y} {terms[y, s]}" for y, s in order))
    listed = {c for d in degrees for t in d["terms"] for i in t["items"] for o in i.get("options", []) for c in o}
    counted = [c for c in listed if "counts" in grades.get(c, {})]
    print(f"{sum('counts' in g for g in grades.values())} courses with grades, {len(counted)} of the {len(listed)} named on a map")
    print(f"{sum(len(p) for p in professors.values())} course and professor pairs, {sum(sum(g['counts']) for g in grades.values() if 'counts' in g):,} grades and drops")

    classes = [names for terms in taught.values() for names in terms.values()]
    print(f"{len(classes)} course and semester pairs, {sum(len(names) == 1 for names in classes)} of them with one professor")

    kept, against = 0, []
    for degree in degrees:
        for term in degree["terms"]:
            for code in {c for i in term["items"] for c in (i.get("options") or [[]])[0]}:
                only = grades.get(code, {}).get("only")
                if only and term["season"] != "Summer":
                    kept += only == term["season"]
                    if only != term["season"]:
                        against.append(f"{degree['id']}: {code} is on the map in {term['season']}, taught only in {only}")
    print(f"{sum('only' in grades.get(c, {}) for c in listed)} courses on maps run only in fall or only in spring. UH's maps agree {kept} times and disagree {len(against)}:", *against[:15], sep="\n  ")


if __name__ == "__main__":
    main()
