"""Builds the site's data from UH's degree maps and the course catalog.

    ./fetch.sh && pip install -r requirements.txt && python build.py

Writes degrees.json, courses.json and search.json to backend/public/data and prints every
place where the result does not match what UH printed on the map.
"""
import json
import re
from pathlib import Path

from corrections import NAMES, ROWS, SPLIT, SUMMERS, TITLES, UH_ARITHMETIC
from courses import load_courses
from minors import build_minors
from plans import PLANS
from read_maps import high, low, read_map, to_credits

HERE = Path(__file__).parent
OUT = HERE.parent / "backend/public/data"
ABBREVIATIONS = {
    "Bachelor of Science": "B.S.", "Bachelor of Arts": "B.A.", "Bachelor of Fine Arts": "B.F.A.",
    "Bachelor of Music": "B.M.", "Bachelor of Business Administration": "B.B.A.",
}
MAP_YEAR = "2026-2027"
COLLEGES = [  # words in the top lines of a map or its department: college
    ("ARCHITECTURE", "Architecture and Design"), ("MCGOVERN", "Arts"), ("BAUER", "Business"),
    ("COLLEGE OF EDUCATION", "Education"), ("COLLEGE OF ENGINEERING", "Engineering"),
    ("HOSPITALITY", "Hospitality"), ("LIBERAL ARTS", "Liberal Arts and Social Sciences"),
    ("NATURAL SCIENCES", "Natural Sciences and Mathematics"), ("NURSING", "Nursing"), ("HOBBY", "Public Affairs"),
    ("UNDERGRADUATE STUDENT SUCCESS", "Integrated Studies"), ("ECONOMICS", "Liberal Arts and Social Sciences"),
]
CORE_AREAS = [  # words in a core row: area code used by the catalog, name
    (r"writ|wid\b|relations writing", "81", "Writing in the Disciplines"),
    (r"lang|phil", "40", "Language, Philosophy & Culture"), (r"life|physical|science i", "30", "Life & Physical Sciences"),
    (r"creative", "50", "Creative Arts"), (r"social|behav", "80", "Social & Behavioral Sciences"),
    (r"history", "60", "American History"), (r"reasoning", "90", "Math Reasoning"), (r"math", "20", "Mathematics"),
]
YEARS = {"1877", "1865", "1500", "1900"}  # history titles, not course numbers


def course_codes(row, subjects):
    """The specific courses a row names, e.g. "MATH 1314/1332" is MATH 1314 and MATH 1332."""
    def scan(text, anywhere):
        text = re.sub(r"\bMath (?=\d)", "MATH ", text)
        text = re.sub(r"(?<=[a-z])\*|[*#^+]", " ", text)
        text = re.sub(r"([A-Z]{3,4})(\d{4})", r"\1 \2", text)
        text = re.sub(r"(\d{3})(\d)/(\d)/(\d)\b", r"\1\2/\1\3/\1\4", text)
        text = re.sub(r"(\d{4}/\d) (\d)\b", r"\1\2", text)
        codes, subject, last = [], None, None
        for m in re.finditer(r"\b([A-Z]{3,4})\b|\b(\d{4})H?\b|(?:/|or |&)\s?(\d{2})\b", text):
            before = text[max(0, m.start() - 6) : m.start()].strip()
            if m[1]:
                subject = m[1] if m[1] in subjects else subject
            elif m[2] and subject and (m[2] not in YEARS or subject == "ARCH") and not m[2].endswith("000"):
                if anywhere or before.endswith((subject, "/", ",", "or", "OR", "and", "&")):
                    last = m[2]
                    codes.append(f"{subject} {last}")
            elif m[3] and subject and last and (anywhere or text[m.start()] == "/"):
                codes.append(f"{subject} {last[:2]}{m[3]}")
        return codes

    codes = list(dict.fromkeys(scan(row["code"], True) + scan(row["title"], False)))
    if not codes and (m := re.match(r"(\d{4})", row["title"])) and re.search(r"\b[A-Z]{3,4}\s*$", row["code"]):
        if not m[1].endswith("000"):  # the number wrapped into the title column
            codes = [f"{row['code'].split()[-1]} {m[1]}"]
    return codes


def alternatives(codes, credits, text):
    """Groups codes into choices. The second digit of a Texas course number is its credit hours,
    so courses that only add up to the row's credits together (a lecture and its lab) stay together."""
    choices, current = [], []
    for code in codes:
        current.append(code)
        hours = sum(int(c.split()[1][1]) for c in current)
        if low(credits) <= hours <= high(credits):
            choices.append(current)
            current = []
        elif hours > high(credits):
            break
    if not current:
        return choices
    return [[c] for c in codes] if len(codes) > 1 and re.search(r"(?i)\bor\b", text) else [codes]


def tidy(text):
    text = re.sub(r"\s*[*^#§†‡°]+\s*|\s\+(?=\s|$)|\+$", " ", text).replace("Click here to enter text.", "")
    return re.sub(r"\s+", " ", re.sub(r"\(\s*\)", "", text)).strip(" ,;:")


SLOT_RULES = [  # the label and the title of a slot often say the same thing twice
    (r"^(BA|BS|Dept\.) Requirement\s+|^Elective (?=\d000)|^NSM (?=NSM|Approved)", ""),
    (r"\bXXXX\s*|\s*See advisor$|^(BA REQ|BS REQ|Integration|AEY)\s+", ""),
    (r"^(\d) (?=Minor \1)|^MINOR ", ""), (r"(?i)^(class block) (?=\1)", ""), (r"^Fundamentals? Arts Fundamentals? Arts? [Ee]lective", "Fundamental Arts Elective"),
    (r"^Appr\. Elective CIS Technical Electives.*", "CIS Technical Elective"), (r"^Minor (?=Technology)", "Minor in "),
    (r"^Approved Elective \(3000 Advanced Physics Elective or 4000 level\)", "Approved Advanced Physics Elective (3000 or 4000 level)"),
    (r"^BS Requirements Core: Math, Math Reasoning, Science$", "Math, Math Reasoning or Science"),
    (r"^BA Foreign Lang[/\\ ]*(CLASS Block)?\s*|^Foreign Lang\. ", ""),
    (r"\bInter\. ", "Intermediate "), (r"(?<=Language )[Il]{2}\b", "II"),
    (r"\bAdv ?Elec\b", "advanced"), (r"^Adv Bus Elec (\S+) level \w+ course", r"Advanced business course, \1 level"), (r"\bGen Elec\b", "Elective"),
    (r"\b(Appr\. )?(Elect?|ELECT?|ELECTIVE)\b\.?(?!ive)", "Elective"),
    (r"^or Minor$", "Elective or minor"), (r"^Minor (?=.*[Mm]inor)|^\d (?=Minor)|^Reasoning (?=.*Reasoning)", ""),
    (r"^([A-Z]{3,4}) (?=.*\b\1\b)", ""), (r"^(?:\w+ )?Elective(?:/Lab| Lab)? (?=.*(?:Elective|elective))", ""),
    (r"^(Fundamentals?|HDFS|ECE|GHL|ELET|INDS|KGMCA|Concentration) (?=\1)", ""), (r"\bCOTA [Bb]lock course", "block course"),
    (r"^(.*?)\s*(\d000(?:-\d000)?) level (?:([A-Z]{3,4}|bus|business) )?course$", r"\1 \3 course, \2 level"),
    (r"^(\d000(?:-\d000)?)-?[Ll]evel (.*)$", r"\2, \1 level"), (r"Capstone ?/ ?Free", "Capstone or Free"),
    (r"^Free Electives$", "Free Elective"), (r"^PHIL (?=Approved)|^Science Elective (?=Life)|^Elective (?=NSM|Writing)|^ARTH [Cc]ourse (?=Art)|^Course (?=20th)", ""), (r"[Mm]inor Course\b", "Minor course"), (r"Course Requirement", "course"),
    (r"^(\d) (?=Minor \1)|^Foreign lang\. ", ""), (r"\bCourse$", "course"), (r"\bElectives$", "Elective"), (r"\(1hr\)", "(1 hr)"), (r"\b12/13xx", "12xx/13xx"),
]


def slot_title(code, title):
    text = f"{code} {title}".strip()
    for pattern, replacement in SLOT_RULES:
        text = re.sub(pattern, replacement, text)
    text = re.sub(r"\b(\w+) \1\b", r"\1", re.sub(r"\s+", " ", text)).replace(" ,", ",").strip()
    return text[:1].upper() + text[1:] if text else "Elective"


def from_text(row):
    if not isinstance(row, str):
        return row
    credits, code, title = row.split("|")
    return {"code": code, "title": title, "text": f"{code} {title}", "credits": to_credits(credits)}


def corrected_rows(number, semester, rows):
    if (number, semester) in ROWS:
        return [from_text(r) for r in ROWS[number, semester]]
    result = []
    for row in rows:
        start = f"{row['code']} {row['title']}".strip()
        key = next((k for k in SPLIT if k[:2] == (number, semester) and (start.startswith(k[2]) if k[2] else not row["text"])), None)
        result += [from_text(r) for r in SPLIT[key]] if key else [row]
    return result


def degree_name(number, lines):
    if number in NAMES:
        return NAMES[number]
    lines = [t.replace("*", "").strip() for t in lines if not re.search(r"(?i)^colleg|^kath|^four|^c\. t|^engineering in|^cullen|^andy|^conrad", t)]
    m = re.match(rf"({'|'.join(sorted(ABBREVIATIONS, key=len, reverse=True))})(?:,\s*(.*))?$", lines[0])
    major, track = (m[2], lines[1] if len(lines) > 1 else "") if m[2] else (lines[1], "")
    return ABBREVIATIONS[m[1]], major, re.sub(r" Concentration$", "", track)


def build_item(row, courses, subjects):
    credits, text = row["credits"], tidy(f"{row['code']} {row['title']}")
    item = {"credits": low(credits)}
    if high(credits) != low(credits):
        item["creditsMax"] = high(credits)
    # "ARTS 3000/4000 level (ARTS 3331 recommended)" is an open row, not a required course
    advice = re.search(r"(?i)^(.*(?:level|elective).*?)\s*\((\w+ \d{4}) recommended\)", tidy(row["title"]))
    if advice:
        return item | {"title": f"{advice[1]}, {advice[2]} recommended"}
    if codes := course_codes(row, subjects):
        item["options"] = alternatives(codes, credits, row["text"])
        for code in codes:
            if code not in courses:
                title = TITLES.get(code) or (tidy(row["title"]) if len(codes) == 1 else "")
                courses[code] = {"title": title or code, "credits": int(code.split()[1][1]), "year": "map", "needs": [], "prerequisites": "", "corequisites": "", "core": []}
        return item
    if re.match(r"(?i)core\b", text) or tidy(row["title"]) in ("US History", "U.S. History"):
        area = next(((code, name) for words, code, name in CORE_AREAS if re.search(words, text.lower())), None)
        if area:
            return item | {"core": area[0], "title": area[1]}
    return item | {"title": slot_title(tidy(row["code"]), tidy(row["title"]))}


def split_electives(item):
    """UH prints some electives as one block of up to 11 credits. Students fill them course by course."""
    if item["credits"] < 5 or "elective" not in item.get("title", "").lower() or "Language" in item["title"]:
        return [item]
    title = item["title"].replace("Electives", "Elective")
    courses, rest = divmod(item["credits"], 3)
    sizes = [3] * courses + [rest] if rest == 2 else [3] * (courses - 1) + [3 + rest]
    return [{"credits": size, "title": title} for size in sizes]


def build_degree(number, source, courses, subjects, problems):
    """One degree, from its map PDF or from a plan typed in plans.py"""
    typed = "semesters" in source
    page = {
        "credits": source["credits"], "summers": [],
        "semesters": [{"printed": printed, "rows": [from_text(r) for r in rows]} for printed, rows in source["semesters"]],
    } if typed else read_map(HERE / f"raw/maps/{number}.pdf")
    summers = SUMMERS.get(number) or [(s["after"], s["rows"]) for s in page["summers"]]
    terms, smallest, largest = [], 0, 0

    def add(season, year, rows, printed=None):
        nonlocal smallest, largest
        rows = [r for r in rows if r["credits"]]
        least, most = sum(low(r["credits"]) for r in rows), sum(high(r["credits"]) for r in rows)
        if printed is not None and (least, most) != (low(printed), high(printed)):
            problems.append(f"{number} {season} {year}: rows add to {least}-{most}, UH printed {printed}")
        smallest, largest = smallest + least, largest + most
        terms.append({"season": season, "year": year, "items": [i for r in rows for i in split_electives(build_item(r, courses, subjects))]})

    for i, semester in enumerate(page["semesters"], 1):
        seasons = source.get("seasons", ["Fall", "Spring"])
        year = (i - 1) // len(seasons) + 1
        add(seasons[(i - 1) % len(seasons)], year, corrected_rows(number, i, semester["rows"]), semester["printed"])
        for after, rows in summers:
            if after == i:
                add("Summer", year, [from_text(r) for r in rows])
    if not smallest <= page["credits"] <= largest:
        problems.append(f"{number} total: rows add to {smallest}-{largest}, UH printed {page['credits']}")

    if typed:
        degree, major, track, college, department = (source[k] for k in ("degree", "major", "track", "college", "department"))
    else:
        degree, major, track = degree_name(number, page["title"])
        heading = " ".join(page["title"] + [source["college"]]).upper()
        college, department = next(name for words, name in COLLEGES if words in heading), source["college"]
    slug = re.sub(r"[^a-z0-9]+", "-", f"{major} {track} {degree.replace('.', '')}".lower()).strip("-")
    return {
        "id": slug, "degree": degree, "major": major, "track": track,
        "college": college, "department": department, "credits": page["credits"],
        "source": source["url"], "year": source.get("year", MAP_YEAR), "terms": terms,
    } | {k: source[k] for k in ("entry", "note") if k in source}


def check_order(degrees, courses):
    """Compares our prerequisites with the order UH prints. Marks the few UH itself does not follow."""
    checked, broken = 0, []
    for degree in degrees:
        term_of = {}
        for t, term in enumerate(degree["terms"]):
            for item in term["items"]:
                for code in (c for option in item.get("options", []) for c in option):
                    term_of.setdefault(code, t)
        loose = {}
        for code, t in term_of.items():
            for i, group in enumerate(courses[code]["needs"]):
                listed = [c for c in group if c.rstrip("~") in term_of]
                if not listed:
                    continue
                checked += 1
                if not any(term_of[c.rstrip("~")] < t + c.endswith("~") for c in listed):
                    together = any(term_of[c.rstrip("~")] == t for c in listed)
                    loose.setdefault(code, {})[i] = "together" if together else "any"
                    broken.append(f"{degree['id']}: {code} is not after {' or '.join(group)}")
        if loose:
            degree["loose"] = loose
    return checked, broken


def search_texts(degrees, courses, texts):
    """The passages behind "Ask the catalog". They hold UH's own wording, so they stay out of git."""
    saved = json.loads((HERE / "raw/chunks.json").read_text())
    passages = [
        {"id": c["id"], "code": c["courseCode"], "title": c["title"], "section": c["section"], "year": c["catalogYear"], "url": c["url"], "content": c["content"]}
        for c in saved
    ]
    for code, (text, url) in texts.items():
        if courses[code]["year"] == "2024-2025":
            text = re.sub(r"\n(From|Scraped|Additional Fee|Repeatability): .*|\nLecture Contact Hours.*", "", text)
            passages.append({"id": "course-" + code.lower().replace(" ", "-"), "code": code, "title": courses[code]["title"], "section": f"{code} {courses[code]['title']}", "year": "2024-2025", "url": url, "content": text})
    for d in degrees:
        name = f"{d['major']}, {d['degree']}" + (f" ({d['track']})" if d["track"] else "")
        lines = [f"{name}: official four-year academic map, {d['credits']} credit hours, {d['department']}"]
        for t in d["terms"]:
            rows = [" or ".join(" + ".join(f"{c} {courses[c]['title']}" for c in o) for o in i["options"]) if "options" in i else i["title"] for i in t["items"]]
            lines.append(f"Year {t['year']} {t['season']}: " + "; ".join(rows))
        passages.append({"id": "map-" + d["id"], "code": None, "title": name, "section": f"{name}: four-year map", "year": d["year"], "url": d["source"], "content": "\n".join(lines)})
    return passages


def main():
    courses, texts = load_courses()
    subjects = {c.split()[0] for c in courses} | {"DSGN", "GSL", "PPE", "ART"}
    problems, sources = [], json.loads((HERE / "maps.json").read_text()) + PLANS
    degrees = [build_degree(f"{i:03d}", s, courses, subjects, problems) for i, s in enumerate(sources, 1)]
    checked, broken = check_order(degrees, courses)
    degrees.sort(key=lambda d: (d["major"], d["degree"], d["track"]))
    assert len({d["id"] for d in degrees}) == len(degrees)

    OUT.mkdir(parents=True, exist_ok=True)
    write = lambda name, data: (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    write("degrees.json", degrees)
    write("courses.json", {c: {k: v for k, v in courses[c].items() if v not in ("", [])} for c in sorted(courses)})
    (HERE / "raw/passages.json").write_text(json.dumps(search_texts(degrees, courses, texts), ensure_ascii=False, indent=1))
    minors = build_minors(problems)
    write("minors.json", minors)
    write("search.json", [[c, courses[c]["title"]] for c in sorted(courses)])

    listed = {c for d in degrees for t in d["terms"] for i in t["items"] for o in i.get("options", []) for c in o}
    unexplained = [p for p in problems if p[:3] not in UH_ARITHMETIC]
    print(f"{len(minors)} minors and tracks, {sum('rules' in m for m in minors)} with their courses")
    named = {c for m in minors for r in m.get("rules", []) for c in r["from"] if re.fullmatch(r"\w+ \d{4}", c)}
    print("Named by a minor but not in the course data:", ", ".join(sorted(named - set(courses))))
    print(f"{len(degrees)} maps, {len(courses)} courses, {len(listed)} of them named on a map")
    print(f"{len({p[:3] for p in problems})} maps where UH's rows do not add up to UH's printed total:", *problems, sep="\n  ")
    print("Unexplained:", unexplained or "none")
    print(f"{checked - len(broken)} of {checked} prerequisite links agree with the order UH prints")
    print("Not in the course data:", ", ".join(sorted(c for c in listed if courses[c]["year"] == "map")))
    

if __name__ == "__main__":
    main()
