"""Turns UH's prerequisite sentences into groups, where every group needs one of its courses.

"MATH 2414 and PHYS 2325 or PHYS 1301" becomes [["MATH 2414"], ["PHYS 2325", "PHYS 1301"]].
A trailing ~ marks a course that may also be taken in the same semester.
Conditions that are not courses (consent, placement, major, grade) are left out; the site shows
UH's own sentence next to the result.
"""
import re

COURSE = r"[A-Z]{3,4}\s?\d{4}"
CONCURRENT = (
    r"(?:(?:credit (?:for|in)|completion of|credit for completion of|prior completion of|completed)?"
    r"\s*(?:,?\s*or/?|and/or)?\s*(?:be )?(?:concurrent(?:ly)?|co-?)\s?-?(?:enroll\w*|registration|registered)(?: in)?"
    r"(?:,? or (?:prior )?(?:completion of|credit for|credit in))?"
    r"|credit for,? or enroll\w*(?: in)?|(?:prerequisite or )?co-?requisites?:?|co-?enroll\w*(?: in)?)"
)
TOKEN = re.compile(
    rf"(?P<concurrent>{CONCURRENT})"
    r"|(?P<same_term>\(?(?:may|can|must)?\s*be (?:taken )?concurrent(?:ly)?\)?)"
    r"|(?P<course>\b(?:(?P<subject>[A-Z]{3,4})\s?)?(?P<number>[1-4](?!000)\d{3})(?:H)?\b"
    r"(?!-|\s*[- ]?level| semester| placement| score))"
    r"|(?P<one_of>\b(?:at least )?one (?:or more )?of (?:the )?following(?: courses)?:?)"
    r"|(?P<major>\b[A-Z][A-Za-z ,/]*?(?:majors?|minors?|track|students?)(?: and (?:majors|minors))?\s*:)"
    r"|(?P<and>\band\b|\bplus\b|\bas well as\b)|(?P<or>\bor\b|\beither\b(?=\s*$))"
    r"|(?P<comma>,)|(?P<stop>;|\.(?=\s|$))|(?P<open>\()|(?P<close>\))|(?P<words>[^\s,;().]+|\.)",
    re.I,
)

# Sentences the rules below read wrongly
BY_HAND = {
    "MATH 3334": [["MATH 2318"], ["MATH 3333~"]],
    "NURS 4216": [["NURS 3312"], ["NURS 3313"]],
    "NURS 4218": [["NURS 3312"], ["NURS 3313"]],
    "NURS 4220": [["NURS 3312"], ["NURS 3313"]],
    "PHYS 3312": [["PHYS 2326", "PHYS 1302"], ["PHYS 2326", "MATH 2415"]],
    "PHYS 3315": [["PHYS 1301", "PHYS 2326"], ["PHYS 1302", "PHYS 2326"], ["MATH 3331~", "MATH 3321~"]],
    "ELET 4350": [["TELS 3363", "ENGI 2304"]],
}


def clean(text):
    text = text.replace("&nbsp;", " ").replace("\u00a0", " ").replace("&", " and ").replace("\u2013", "-")
    text = re.sub(r"(?i)\[Inactive\]|\((?:formerly|formlery|previously|old)[^)]*\)", "", text)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"(?i)\ball prerequisites must[^.;]*|From: 20\d\d.*", "", text)
    sentences = re.split(r"(?<=[.;])\s+", text)
    text = " ".join(s for s in sentences if not re.search(r"(?i)may not|do not need|cannot", s))
    text = re.sub(rf"(?i)placement in(?:to)? {COURSE}", "placement", text)
    # "BIOL 1306/BIOL 1106" is a lecture and its lab, other slashes are choices
    text = re.sub(r"\b([A-Z]{3,4}) (\d)3(\d\d)\s?/\s?\1 (\d)1\3\b", r"\1 \g<2>3\3 and \1 \g<4>1\3", text)
    text = re.sub(rf"({COURSE})\s?/\s?(\d{{4}})\b", r"\1 or \2", text)
    text = re.sub(rf"({COURSE})\s?/\s?({COURSE})", r"\1 or \2", text)
    return re.sub(r"\b(and|or) (?=\1\b)", "", text).strip()


def tokenize(text):
    tokens, subject = [], None
    kinds = ("concurrent", "same_term", "course", "one_of", "major", "and", "or", "comma", "stop", "open", "close", "words")
    for m in TOKEN.finditer(text):
        kind = next(k for k in kinds if m[k] is not None)
        if kind == "course":
            if m["subject"] and m["subject"].isupper():
                subject = m["subject"]  # "MATH 2415 and 3321": the subject carries over
            if subject:
                tokens.append(("course", f"{subject} {m['number']}"))
        elif kind == "same_term":
            for i in range(len(tokens) - 1, -1, -1):
                if tokens[i][0] == "course":
                    tokens[i] = ("course", tokens[i][1] + "~")
                    break
        elif kind == "words" and tokens and tokens[-1][0] == "words":
            tokens[-1] = ("words", f"{tokens[-1][1]} {m[0]}")
        else:
            tokens.append((kind, m[0]))
    return tokens


# A parsed sentence is ("course", code), ("and", [...]), ("or", [...]) or None when it names no course.
def combine(kind, parts):
    flat = []
    for part in parts:
        if part:
            flat += part[1] if part[0] == kind else [part]
    if len(flat) < 2:
        return flat[0] if flat else None
    return kind, flat


def allow_same_term(tree):
    if tree is None:
        return None
    if tree[0] == "course":
        return "course", tree[1].rstrip("~") + "~"
    return tree[0], [allow_same_term(part) for part in tree[1]]


def split_on(tokens, kind):
    parts, depth = [[]], 0
    for token in tokens:
        depth += (token[0] == "open") - (token[0] == "close")
        depth = max(0, depth)
        if depth == 0 and token[0] == kind:
            parts.append([])
        else:
            parts[-1].append(token)
    return parts


def has_course(tokens):
    return any(kind == "course" for kind, _ in tokens)


def parse(tokens):
    if not has_course(tokens):
        return None
    if any(kind == "major" for kind, _ in tokens):  # "Math majors: ...; Engineering majors: ..."
        return combine("or", [parse(part) for part in split_on(tokens, "major")])

    clauses = split_on(tokens, "stop")
    if len(clauses) > 1:
        needed = []
        for clause in clauses:
            alternative = False
            while clause and clause[0][0] in ("or", "comma", "and"):
                alternative = alternative or clause[0][0] == "or"
                clause = clause[1:]
            tree = parse(clause)
            if tree and alternative and needed:
                needed = [combine("or", [combine("and", needed), tree])]
            elif tree:
                needed.append(tree)
        return combine("and", needed)

    # "A and B, or C": C replaces everything before the comma
    depth = 0
    for i in range(len(tokens) - 1, 0, -1):
        depth += (tokens[i][0] == "close") - (tokens[i][0] == "open")
        if depth or tokens[i][0] != "or" or tokens[i - 1][0] != "comma":
            continue
        left, right = tokens[: i - 1], tokens[i + 1 :]
        level, ands = 0, []
        for j, (kind, _) in enumerate(left):
            level += (kind == "open") - (kind == "close")
            if level == 0 and kind == "and":
                ands.append(j)
        listed = ands and any(
            kind == "comma" and has_course(left[ands[-1] : j]) for j, (kind, _) in enumerate(left) if j > ands[-1]
        )
        if ands and not listed:
            other = parse(right)
            return combine("or", [parse(left), other]) if other else parse(left)
        if not has_course(right):
            return parse(left)
        break
    return parse_list(tokens)


def parse_list(tokens):
    """Reads a row of courses joined by and, or and commas. 'or' binds tighter than 'and'."""
    items, joined, same_term, one_of, i = [], None, False, False, 0

    def add(tree):
        nonlocal joined
        items.append([joined, tree])
        joined = None

    while i < len(tokens):
        kind, value = tokens[i]
        following = tokens[i + 1][0] if i + 1 < len(tokens) else None
        if kind == "open":
            depth, end = 1, i + 1
            while end < len(tokens) and depth:
                depth += (tokens[end][0] == "open") - (tokens[end][0] == "close")
                end += 1
            inner = parse(tokens[i + 1 : end - 1] if depth == 0 else tokens[i + 1 : end])
            if inner:
                if following in ("or", "and") and items:  # "A (or B)"
                    joined = following
                add(allow_same_term(inner) if same_term else inner)
            i = end
            continue
        if kind == "course":
            add(("course", value.rstrip("~") + "~" if same_term else value))
        elif kind == "concurrent":
            same_term = True
        elif kind == "and":
            if following == "words":
                same_term = False
            joined = "and"
        elif kind == "or":
            joined = "or"
        elif kind == "one_of":
            one_of = True
            if following == "open":
                rest = [("or", "or") if t[0] == "comma" else t for t in tokens[i + 2 :]]
                tokens = tokens[: i + 1] + [("open", "(")] + rest
        elif kind == "comma":
            joined = joined or ("or" if one_of and items and items[-1][1] else "comma")
        elif kind == "words":
            if joined is not None or not items or items[-1][1] is None:
                add(None)
            if re.search(r"(?i)\b(grade|credit for)\b", value) and not (i and tokens[i - 1][0] == "concurrent"):
                same_term = False
        i += 1

    # "A, B, or C" is a choice only when that "or" is the last word joining courses
    joins = [j for j, (how, tree) in enumerate(items) if how in ("and", "or") and tree is not None]
    last = items[joins[-1]][0] if joins else "and"
    if joins and any(how == "comma" and tree for how, tree in items[joins[-1] + 1 :]):
        last = "and"
    for j, item in enumerate(items):
        if item[0] == "comma":
            choice = last == "or" and j < joins[-1] and all(items[k][0] == "comma" for k in range(j, joins[-1]))
            item[0] = "or" if choice else "and"

    groups = []
    for how, tree in items:
        if groups and how == "or":
            groups[-1].append(tree)
        elif not (groups and how is None and tree is None):
            groups.append([tree])
    return combine("and", [combine("or", group) for group in groups])


def to_groups(tree):
    if tree is None:
        return []
    kind, value = tree
    if kind == "course":
        return [[value]]
    if kind == "and":
        return [group for part in value for group in to_groups(part)]
    groups = [[]]
    for part in value:
        groups = [a + b for a in groups for b in to_groups(part)]
    return groups


def prerequisite_groups(code, prerequisites, corequisites=""):
    if code in BY_HAND:
        return BY_HAND[code]
    trees = parse(tokenize(clean(prerequisites))), allow_same_term(parse(tokenize(clean(corequisites))))
    groups = []
    for group in to_groups(trees[0]) + to_groups(trees[1]):
        group = [c for c in dict.fromkeys(group) if c + "~" not in group and c.rstrip("~") != code]
        if group and group not in groups:
            groups.append(group)
    groups = [g for g in groups if not any(set(other) < set(g) for other in groups)]
    return [g for g in groups if not (len(g) == 1 and [g[0] + "~"] in groups)]
