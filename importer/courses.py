"""Loads UH course facts: title, credits, prerequisites and core areas.

Most come from the 2024-2025 catalog in the cougargrades/publicdata set. COSC and MATH come from
the 2026-2027 catalog pages saved by hand for the site's catalog search (raw/chunks.json).
"""
import csv
import html
import json
import re
from pathlib import Path

from prerequisites import prerequisite_groups

HERE = Path(__file__).parent
DATASET = HERE / "raw/publicdata/documents/edu.uh.publications.courses"
SAVED_PAGES = HERE / "raw/chunks.json"
STANDING = {"sophomore": 30, "junior": 60, "senior": 90}


def page_text(page):
    body = page.split("edu-uh-publications-primary-content", 1)[-1].split(">", 1)[-1]
    body = re.sub(r"<(br|hr|/h3|/p|/li)[^>]*>", "\n", re.sub(r"\s+", " ", body))
    text = html.unescape(re.sub("<[^>]+>", "", body)).replace("\xa0", " ")
    return "\n".join(re.sub(r" +", " ", line).strip() for line in text.split("\n") if line.strip())


def field(text, name):
    m = re.search(rf"(?im)^(?:{name})\s*:?\s*(.*(?:\n(?!Description|Coreq|Co-req|Prereq|Note|Repeat|Additional|Fee|Core Cat|TCCNS|Typically|Cross|From:|Scraped|[A-Z][A-Za-z ]{{2,30}}:).*)*)", text)
    value = re.sub(r"\s+", " ", m[1]).strip() if m else ""
    value = re.sub(r"\s+([,.;:)])", r"\1", value.replace("&nbsp;", " ")).replace("( ", "(")
    return "" if value.lower().strip(" .") in ("none", "n/a") else value


def describe(code, title, text, year):
    prerequisites = field(text, r"Prerequisites?(?:\(s\))?")
    corequisites = field(text, r"Co-?requisites?(?:\(s\))?")
    credits = re.search(r"Credit Hours?:\s*([\d.]+)(?:\s*-\s*([\d.]+))?", text)
    standing = re.search(r"(?i)\b(sophomore|junior|senior) (?:standing|status|classification)", prerequisites)
    course = {
        "title": html.unescape(title).strip(),
        "credits": round(float(credits[1])) if credits else int(code.split()[1][1]),
        "year": year,
        "needs": prerequisite_groups(code, prerequisites, corequisites),
        "prerequisites": prerequisites,
        "corequisites": corequisites,
        "core": sorted({a for line in re.findall(r"Core Category:\s*(.*)", text) for a in re.findall(r"[(\[](\d\d)[)\]]", line)}),
    }
    if standing:
        course["standing"] = STANDING[standing[1].lower()]
    return course


def load_courses():
    courses, texts = {}, {}
    with open(DATASET / "52.csv") as rows:
        for row in csv.DictReader(rows):
            m = re.match(r"([A-Z]{2,4}) (\d{4})\s*-?\s*(.*)", row["course_title"].strip())
            page = DATASET / f"52/52-{row['coid']}.html"
            if m and page.exists():
                code, text = f"{m[1]} {m[2]}", page_text(page.read_text(encoding="utf8"))
                url = f"https://publications.uh.edu/preview_course_nopop.php?catoid=52&coid={row['coid']}"
                courses[code], texts[code] = describe(code, m[3], text, "2024-2025"), (text, url)
    for chunk in json.loads(SAVED_PAGES.read_text()):
        if code := chunk.get("courseCode"):
            core = courses.get(code, {}).get("core", [])
            courses[code] = describe(code, chunk["title"], chunk["content"], "2026-2027")
            courses[code]["core"] = courses[code]["core"] or core
            texts[code] = (chunk["content"], chunk["url"])
    return courses, texts
