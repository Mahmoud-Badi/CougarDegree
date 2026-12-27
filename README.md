# CougarDegree

A degree planner for University of Houston students, covering 152 degree maps. Live at [cougar-degree.vercel.app](https://cougar-degree.vercel.app/). Free, no account.

![The computer science map with 34 credits marked as passed and arrows to the courses that open next](docs/map.jpg)

- **Map.** See a degree as a map of prerequisites. Mark what you have passed, or paste your transcript, and see what you can take next.
- **Plan.** Lay out the semesters you have left, with your own start term, credit limit and summer choice. Move any course to another semester and see what that breaks. Share it as a link or print it.
- **Workload.** Every semester is rated light, normal or heavy from past grades. One tap spreads the hard courses out without moving graduation.
- **Grades and professors.** See how past students did in a course and compare the professors who taught it.
- **Switch.** Compare how many of your credits would count toward each of the other degrees.
- **Courses.** Look up a course to see what it needs and what it opens.
- **Ask the catalog.** Ask a question and get an answer with links to the catalog sections it came from, or "I don't know" when the catalog doesn't say.

This started as a hackathon project in 2025. It is not an official UH site, so check any plan with an advisor.

## Where the data comes from

| Data | Source | Year |
|---|---|---|
| 152 degree maps | The [UHin4 academic maps](https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/), read from UH's PDFs | 2026-2027 |
| 4,045 courses | [cougargrades/publicdata](https://github.com/cougargrades/publicdata), a public copy of the undergraduate catalog | 2024-2025 |
| 118 COSC and MATH courses | Catalog pages saved by hand | 2026-2027 |
| 37 courses | Named on a map but missing from both catalogs, so they have no prerequisites here | |
| Grades for 2,454 courses | [UH grade records](https://github.com/cougargrades/publicdata/tree/master/documents/edu.uh.grade_distribution) released through public records requests, collected by CougarGrades | Fall 2021 to Spring 2026, without summer 2025 |

The importer in [`importer/`](importer) turns the PDFs into data and checks its own work:

- It adds up the credits on every map and compares them with the total UH printed. 145 of 152 match. The other 7 are listed in the importer with the arithmetic slip in UH's PDF that explains each one.
- It compares prerequisites with the order UH prints the courses in. 3,398 of 3,443 links agree. The other 45 are relaxed (same semester allowed, or not enforced), so the planner never contradicts UH's own map.
- [`grades.py`](importer/grades.py) adds up 1.6 million grades and drops by course and by professor. It covers 1,077 of the 1,191 courses named on maps, and leaves out every course and professor with fewer than 20 grades. Where UH's average counts a "satisfactory" as zero, it uses the letter grades instead.
- The same records show which courses only run in fall or only in spring. UH's maps agree 584 times and disagree 31 times. Where they disagree, the map wins.
- Rows the reader could not handle are typed in by hand in [`corrections.py`](importer/corrections.py), next to the map and semester they belong to.

## How the planner works

There is no AI in the planner. The same courses always give the same plan.

1. Each map becomes a graph. A prerequisite is a list of groups, and you need one course from every group. Some are fine to take in the same semester.
2. If UH's own semester order still fits, the plan keeps it.
3. If not, it packs your remaining courses in many different orders, putting long prerequisite chains first, keeps the plan with the fewest semesters, then evens out the credits.

4. It keeps courses out of semesters they have not run in.

### Workload

A course's difficulty is the share of past students who got a D or an F, or dropped. A semester's weight is its credits, each counted `1 + 2 × share` times. "Heavy" means heavier than about 5 in 6 of the semesters on UH's own maps.

"Spread out the hard courses" starts from the plan and keeps moving one course, or swapping two, while that evens out the weights and breaks no rule. On 912 generated plans this cut heavy semesters from 499 to 106, with the same graduation date every time.

This measures grades, not hours. A small upper-level class can look easier than it is, because the students who reach it are the ones who passed everything before it.

### Tests

The tests build plans for all 152 degrees from 1,824 generated starting points and check every one, before and after spreading: no course before its prerequisites, no semester over the limit, no course in a season it does not run in, nothing missing and nothing repeated.

Finding the shortest plan is a hard scheduling problem, so this one is not always the shortest. On 1,216 generated cases, about 1 in 10 came out one semester longer than a simple lower bound, and none came out more than one longer. That was measured before the planner knew which season a course runs in.

## How Ask the catalog works

```mermaid
flowchart LR
    Q[Question] --> C[Find course codes in it]
    C --> S[Search 4,336 passages<br/>by meaning and by words]
    S --> M{Anything relevant?}
    M -- No --> N["I don't know"]
    M -- Yes --> G[Gemini answers<br/>from those passages]
    G -- Not in them --> N
    G --> A[Answer with catalog links]
```

Passages live in Neon Postgres with pgvector. Two details matter most:

- **Course codes are matched exactly.** Embeddings see "COSC 3360" and "COSC 3320" as nearly the same text, so a question that names a course only searches passages that mention it.
- **The model never writes links.** It returns source numbers and the server looks up the link, so a link can't be made up.

If Gemini is down or over its quota, search falls back to words only, and the page shows the matching sections without a written answer.

### Evaluation

25 questions, 20 that the catalog answers and 5 that it doesn't:

| | Vectors only | Vectors and course codes | Words only |
|---|---|---|---|
| Passages indexed | 139 (COSC and MATH) | 139 (COSC and MATH) | 4,336 (all subjects) |
| Found every needed section | 17/20 | 20/20 | 17/20 |
| Correct answers | 21/25 | 24/25 | 20/25 |
| Said "I don't know" when it should | 5/5 | 5/5 | 5/5 |

How to read this:

- The first two columns are from the earlier version of this project, which covered two subjects. The last is the current site with vectors turned off, which is its fallback. The full setup has not been measured on all subjects yet, because the free embedding quota is 1,000 passages a day and loading is still in progress.
- It is a small test. One question is worth 4 points, each version ran once, and scores move by a question or two between runs.
- The 20 answerable questions are all about computer science and math, so it says little about other subjects.
- Claude helped write the questions and expected answers from the catalog text. A second Gemini model graded the answers.
- One question changed for the last column. "What are the requirements for the biology BS?" used to be unanswerable. The site covers biology now, so a question about the MBA replaced it.

Questions, answers and grades are in [`backend/scripts/eval`](backend/scripts/eval).

## Stack

Next.js 16 (App Router, React Compiler), React 19, TypeScript, Motion, Neon Postgres with pgvector, Gemini, Vitest, Vercel. The importer is Python with pdfplumber. Styling is plain CSS. Major and course pages are built ahead of time as static HTML.

## Run it locally

You need Node.js 22 or newer.

```bash
git clone https://github.com/Mahmoud-Badi/CougarDegree.git
cd CougarDegree/backend
npm install
npm run dev
```

Open http://localhost:3001. The maps and the planner need no keys. Ask the catalog needs a [Gemini API key](https://aistudio.google.com/apikey) and a [Neon](https://neon.com) database: copy `.env.example` to `.env` and fill it in.

```bash
npm test              # unit tests, no keys needed
npm run eval -- name  # the 25 questions, uses Gemini quota
```

### Rebuild the data

```bash
cd importer
pip install -r requirements.txt
sh fetch.sh           # downloads the PDFs and the course data
python build.py       # writes the maps and courses to backend/public/data
python grades.py      # writes the grades and professors
cd ../backend
npm run catalog:load  # fills the database, continues where it stopped
```

UH's catalog text is not in this repo. The 2026-2027 COSC and MATH courses come from catalog pages saved from a browser into `importer/raw/saved-pages` and read with `npm run catalog:chunk`.

### Deploy

Import the repo in Vercel, set the root directory to `backend`, and add `GEMINI_API_KEY` and `DATABASE_URL`. The build runs the tests first, so a failing test stops the deploy.

## Layout

```
importer/              PDFs and catalog to JSON, with checks
backend/
  app/                 Pages, share images and the API route
  components/          The map, the planner and search
  lib/                 Graph, planner, transcript matching
  lib/catalog/         Search and answers
  public/data/         Generated data
  scripts/             Database loading and the evaluation
```

## Known limits

- Outside COSC and MATH, prerequisites are from 2024-2025. Some will have changed.
- It does not check grades, GPA, residency, advanced hours, transfer rules, admission to a college, or next semester's class schedule and professors.
- Maps are for students starting in 2026-2027. Earlier students may follow an older catalog.
- Professor reviews are links to Rate My Professors, because its terms do not allow copying them.
- UH publishes no UHin4 map for some degrees, such as the Bachelor of Architecture, so they are missing here.
- Ask the catalog uses free quotas and allows 20 questions an hour per visitor.

## Credits

Course and grade data from [CougarGrades](https://cougargrades.io). The typeface is [Archivo](https://github.com/Omnibus-Type/Archivo), under the [SIL Open Font License](backend/app/archivo-LICENSE.txt).
