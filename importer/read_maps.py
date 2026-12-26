"""Reads UH's four-year academic map PDFs into rows of course, title and credits.

The PDFs are tables with a Fall half and a Spring half per year. Text order inside them is
unreliable, so rows are rebuilt from positions: the two credit columns are located first, then
every word is assigned to the row whose borders (or, failing that, whose credit number) is closest.
"""
import re
from statistics import median

import pdfplumber

CREDITS = re.compile(r"\d{1,2}(-\d{1,2})?")
HEADER = re.compile(r"Semester\s*[12].*Semester\s*2")
MILESTONE = re.compile(r"(?i)milestone|apply for grad")
SIDEWAYS = ("YEAR", "RAEY")  # the rotated "YEAR 1" label at the edge of each table


def to_credits(text):
    return int(text) if text.isdigit() else text


def low(credits):
    if credits is None:
        return 0
    return credits if isinstance(credits, int) else int(credits.split("-")[0])


def high(credits):
    if credits is None:
        return 0
    return credits if isinstance(credits, int) else int(credits.split("-")[1])


def centre(word):
    return (word["x0"] + word["x1"]) / 2


def lines_of(words, tolerance=3.5):
    rows = []
    for word in sorted(words, key=lambda w: w["y"]):
        if rows and abs(rows[-1][0]["y"] - word["y"]) <= tolerance:
            rows[-1].append(word)
        else:
            rows.append([word])
    return [sorted(row, key=lambda w: w["x0"]) for row in rows]


def text_of(words):
    return " ".join(w["text"] for row in lines_of(words) for w in row)


def line_text(row):
    return " ".join(w["text"] for w in row)


def merge_close(values, tolerance):
    groups = []
    for value in sorted(values):
        if groups and value - groups[-1][-1] <= tolerance:
            groups[-1].append(value)
        else:
            groups.append([value])
    return [sum(g) / len(g) for g in groups]


def load(path):
    """All words and horizontal rules of a PDF, with the pages stacked below each other."""
    words, rules, offset = [], [], 0
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            for w in page.dedupe_chars(tolerance=1).extract_words(x_tolerance=1.5, y_tolerance=2):
                words.append({"text": w["text"], "x0": w["x0"], "x1": w["x1"], "y": (w["top"] + w["bottom"]) / 2 + offset})
            rules += [(e["top"] + offset, e["x0"], e["x1"]) for e in page.edges if e["orientation"] == "h"]
            offset += page.height
    return words, rules


def credit_columns(body, left, right):
    digits = [centre(w) for w in body if re.fullmatch(r"[1-6]", w["text"]) and w["x0"] > left + 60]

    def densest(values):
        x = max(values, key=lambda v: sum(abs(v - other) < 5 for other in values))
        return median([v for v in values if abs(v - x) < 5])

    width = right - left
    return densest([x for x in digits if x < left + width * 0.62]), densest([x for x in digits if x > left + width * 0.72])


def title_column(body, start, end):
    """Where titles start: right after the usual 'ABCD 1234'."""
    found = []
    for row in lines_of([w for w in body if start <= w["x0"] < end and w["text"] not in SIDEWAYS]):
        row = [w for w in row if not re.fullmatch(r"[YEAR1-6]", w["text"])]
        for i in range(min(2, len(row) - 2)):
            if re.fullmatch(r"\*?[A-Z]{3,4}", row[i]["text"]) and re.fullmatch(r"[\dx/]{4,}", row[i + 1]["text"]):
                found.append(row[i + 2]["x0"])
                break
    return median(found) if found else start + 70


def read_rows(words, rules, top, bottom, start, end, credit_x):
    """Splits one semester into (words, credits) pairs."""
    inside = [w for w in words if top + 4 < w["y"] < bottom and start <= w["x0"] < end]
    borders = []
    for y in merge_close([y for y, x0, x1 in rules if top - 2 < y < bottom + 8 and min(x1, end) > max(x0, start)], 2.5):
        covered = sum(max(0, min(x1, credit_x) - max(x0, start)) for ry, x0, x1 in rules if abs(ry - y) < 2.5)
        if covered > 0.55 * (credit_x - start):
            borders.append(y)
    edges = [top + 3] + [y for y in borders if y > top + 4] + [bottom]
    bands = [b for b in ([w for w in inside if a <= w["y"] < z] for a, z in zip(edges, edges[1:])) if b]

    def credits_in(band):
        numbers = [w for w in band if CREDITS.fullmatch(w["text"])]
        exact = [w for w in numbers if abs(centre(w) - credit_x) < 9 or w["x0"] <= credit_x + 9 and w["x1"] >= credit_x - 9]
        if exact:
            return exact
        last = lambda w: not any(o["x0"] > w["x0"] for o in band if abs(o["y"] - w["y"]) < 3.5)
        return [w for w in numbers if abs(centre(w) - credit_x) < 26 and last(w)][:1]

    found = [credits_in(band) for band in bands]
    if all(len(c) == 1 or not c and MILESTONE.search(text_of(b)) for c, b in zip(found, bands)):
        return [([w for w in b if w not in c], to_credits(c[0]["text"]) if c else None) for b, c in zip(bands, found)]

    # The borders do not separate every row: give each line of text to the closest credit number.
    numbers = sorted((w for c in found for w in c), key=lambda w: w["y"])
    parts, loose = [[] for _ in numbers], []
    for line in lines_of([w for w in inside if not any(w is n for n in numbers)], 2.5):
        if not numbers or MILESTONE.search(text_of(line)):
            loose.append((line, None))
        else:
            parts[min(range(len(numbers)), key=lambda i: abs(numbers[i]["y"] - line[0]["y"]))] += line
    return [(p, to_credits(n["text"])) for p, n in zip(parts, numbers)] + loose


def read_summers(lines, headers):
    summers = []
    for i, line in enumerate(lines):
        text = line_text(line)
        if line in headers or line[0]["y"] < headers[0][0]["y"] or "summer" in text or re.search(r"Summer (at|session|trailer)", text):
            continue
        if not re.search(r"(remmuS|Summer|May-Mester).*(Semester|Total|Elective)|^Semester 1 Total", text):
            continue
        rows, printed = [], None
        for row in (lines[i:] if "May-Mester" in text else lines[i + 1:])[:8]:
            if row in headers:
                break
            text = re.sub(r"^(May-Mester|remmuS|REMMUS|Summer)\s*", "", line_text(row))
            if hours := re.search(r"Semester Hours (\d+)", text):
                printed = int(hours[1])
                break
            if m := re.match(r"^(\*?[A-Z]{3,4} [\dx]{4}|)\s*(.*?)\s+(\d{1,2})$", text):
                rows.append({"text": f"{m[1]} {m[2]}".strip(), "code": m[1], "title": m[2], "credits": int(m[3])})
        if rows:
            years = sum(1 for h in headers if h[0]["y"] < line[0]["y"])
            summers.append({"after": years * 2, "rows": rows, "printed": printed})
    return summers


def read_map(path):
    words, rules = load(path)
    lines = lines_of(words)
    headers = [r for r in lines if HEADER.search(line_text(r))]
    hours = [r for r in lines if re.search(r"(Semester|Total|Credit)\s*(Credit )?Hours", line_text(r))]
    years = []
    for i, header in enumerate(headers):
        top = header[0]["y"]
        following = headers[i + 1][0]["y"] if i + 1 < len(headers) else 1e9
        total = next((r for r in hours if top < r[0]["y"] < following), None)
        years.append((top, total, total[0]["y"] - 4 if total else following - 4))

    totals_x = median([w["x0"] for h in headers for w in h if w["text"].startswith("Total")] or [1e9])
    body = [w for w in words if w["x0"] < totals_x - 8 and any(top + 4 < w["y"] < bottom for top, _, bottom in years)]
    left = min(w["x0"] for w in body if re.match(r"^\*?([A-Z]{3,4}|CORE)$", w["text"]) and w["text"] not in SIDEWAYS)
    fall_x, spring_x = credit_columns(body, left, totals_x if totals_x < 1e9 else max(w["x1"] for w in body))
    halves = [(left - 7, fall_x + 9, fall_x), (fall_x + 9, spring_x + 9, spring_x)]
    titles_x = [title_column(body, start, end) for start, end, _ in halves]
    words = [w for w in words if w["text"] not in SIDEWAYS and not (re.fullmatch(r"[YEAR]|[1-6]", w["text"]) and w["x1"] < left + 3)]

    semesters = []
    for top, total, bottom in years:
        for (start, end, credit_x), title_x in zip(halves, titles_x):
            rows = []
            for part, credits in read_rows(words, rules, top, bottom, start, end, credit_x):
                if part or credits is not None:
                    rows.append({
                        "text": text_of(part),
                        "code": text_of([w for w in part if w["x0"] < title_x - 3]),
                        "title": text_of([w for w in part if w["x0"] >= title_x - 3]),
                        "credits": credits,
                    })
            printed = [w for w in total or [] if CREDITS.fullmatch(w["text"]) and start <= w["x0"] < end + 4]
            semesters.append({"rows": rows, "printed": to_credits(printed[-1]["text"]) if printed else None})

    after = [line_text(r) for r in lines if r[0]["y"] > max((t[0]["y"] for _, t, _ in years if t), default=0) + 2]
    credits = next((int(t) for t in after[:6] if re.fullmatch(r"1\d\d", t)), None)
    if credits is None and (m := re.search(r"\b(1[1-9]\d)\b", " ".join(after[:3]))):
        credits = int(m[1])
    return {
        "title": [line_text(r) for r in lines if r[0]["y"] < headers[0][0]["y"] - 3],
        "semesters": semesters,
        "summers": read_summers(lines, headers),
        "credits": credits,
    }
