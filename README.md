# CougarDegree

A degree planner for University of Houston students, covering 160 degree plans and 111 minors. Live at [cougar-degree.vercel.app](https://cougar-degree.vercel.app/). Free, no account.

![A made-up student's page with degree progress, GPA by semester and next semester's courses](docs/grades.jpg)

- **My grades.** Open your transcript PDF and see every class with its grade and professor, how it compares with the average, how much of the degree is done, your GPA over time and what to take next. There is a [made-up student](https://cougar-degree.vercel.app/my-grades?example=1) to try it with.
- **Map.** See a degree as a map of prerequisites. Mark what you have passed and see what you can take next.
- **Plan.** Lay out the semesters you have left, with your own start term, credit limit and summer choice. Move any course to another semester and see what that breaks. Share it as a link or print it.
- **Pick a class.** Tap a row like "COSC Advanced Elective" and get only the courses that fit it, with how hard each one was. The ones you can take by that semester come first.
- **My week.** See the real classes UH offers for your planned courses: professor, past grades, time, room, format and seats. One tap builds a week without overlaps, with the professors whose past students got the best grades, around the hours and days off you want. Copy the class numbers and sign up in myUH.
- **Workload.** Every semester is rated light, normal or heavy from past grades. One tap spreads the hard courses out without moving graduation.
- **Checklist.** See what is left before graduation: next semester, credits, each core area, the steps UH leaves to you, and the rules that cost students time or money.
- **Minors.** Find the minors your courses already cover the most, and put the rest in your plan where they cost the fewest extra credits. You can have several. For a minor that is only in UH's catalog, paste UH's page and the site picks out the courses.
- **Second major or degree.** See how much of another major your plan already covers, and add the rest.
- **Capstone.** Science and math majors need one. A minor or second major can cover it, or a set of senior courses that go in the rows UH keeps for it.
- **GPA.** See the average you need for the GPA you want, and how one semester changes it.
- **Grades and professors.** See how past students did in a course, compare the professors who taught it, and add the one you want to your plan. Short notes say where a professor's grades differ from the rest of the course.
- **Switch.** Compare how many of your credits would count toward each of the other degrees.
- **Courses.** Look up a course to see what it needs and what it opens.
- **Keep it.** Save a copy of your plans and grades as a file and open it on another device. There is no account, and Safari can clear a site you have not opened for a week.
- **Ask the catalog.** Ask a question and get an answer with links to the catalog sections it came from, or "I don't know" when the catalog doesn't say.

It works on phones, installs to the home screen, has a dark theme, and Command K (or Control K) finds any major or course.

![The computer science map: passed courses in black, courses that are open next with a red border, and arrows between them](docs/map.jpg)

This started as a hackathon project in 2025. It is not an official UH site, so check any plan with an advisor.

## Where the data comes from

| Data | Source | Year |
|---|---|---|
| 156 degree maps | The [UHin4 academic maps](https://www.uh.edu/retention-graduation-initiatives/uhin4/maps/), read from UH's PDFs | 2026-2027, except Public Policy (2025-2026) and Mathematics teachHOUSTON (2024-2025) |
| 4 degrees without a map | The colleges' own degree plans, typed into [`plans.py`](importer/plans.py): Architecture (2022), Multidisciplinary Engineering (2026-2027), Nursing Second Degree (2023-2024) and RN to BSN (2022-2023) | |
| 111 minors | UH's list of minors. 46 have their courses, from department pages, in [`minors.py`](importer/minors.py). For the other 65, students paste the list from UH's page | 2026-2027 list, the page says the year of each source |
| 4,045 courses | [cougargrades/publicdata](https://github.com/cougargrades/publicdata), a public copy of the undergraduate catalog | 2024-2025 |
| 118 COSC and MATH courses | Catalog pages saved by hand | 2026-2027 |
| 38 courses | Named on a map but missing from both catalogs, so they have no prerequisites here | |
| 5,003 classes (4,122 in Spring 2027, 881 in Summer 2027) | [UH's public class search](https://classbrowser.uh.edu) | Saved December 28, 2026, without study abroad and independent study |
| Grades for 2,454 courses | [UH grade records](https://github.com/cougargrades/publicdata/tree/master/documents/edu.uh.grade_distribution) released through public records requests, collected by CougarGrades | Fall 2021 to Spring 2026, without summer 2025 |

The importer in [`importer/`](importer) turns the PDFs into data and checks its own work:

- It adds up the credits on every map and compares them with the total UH printed. 148 of 156 match. The other 8 are listed in the importer with the arithmetic slip in UH's PDF that explains each one.
- It compares prerequisites with the order UH prints the courses in. 3,555 of 3,603 links agree. The other 48 are relaxed (same semester allowed, or not enforced), so the planner never contradicts UH's own map.
- [`grades.py`](importer/grades.py) adds up 1.6 million grades and drops by course and by professor. It covers 1,109 of the 1,227 courses named on maps, and leaves out every course and professor with fewer than 20 grades. Where UH's average counts a "satisfactory" as zero, it uses the letter grades instead.
- The same records show which courses only run in fall or only in spring. UH's maps agree 611 times and disagree 31 times. Where they disagree, the map wins.
- Rows the reader could not handle are typed in by hand in [`corrections.py`](importer/corrections.py), next to the map and semester they belong to.

## How the planner works

There is no AI in the planner. The same courses always give the same plan.

1. Each map becomes a graph. A prerequisite is a list of groups, and you need one course from every group. Some are fine to take in the same semester.
2. If UH's own semester order still fits, the plan keeps it.
3. If not, it packs your remaining courses in many different orders, putting long prerequisite chains and once-a-year courses first, keeps the plan with the fewest semesters, then evens out the credits.
4. It keeps courses out of semesters they have not run in.

### My week

UH's class search lists one row per class. [`schedule.py`](importer/schedule.py) turns that into times the planner can compare, and matches "Long,Kevin B" with the name in the grade records. The builder then:

1. Pairs every lecture with a lab of the same session, and with the same professor's lab when there is one. UH's list doesn't say which ones belong together, so the page tells students to check.
2. Drops classes that are full or outside the student's hours.
3. Searches the combinations, best professors first, and skips a branch as soon as two classes overlap or it can't beat the five weeks it has. A week's score is the average grade each professor gave in that course, times its credits.
4. When not everything fits, it leaves out as few courses as possible and says which.

Seats are a snapshot. Each class links to UH's page for the number right now.

### Workload

A course's difficulty is the share of past students who got a D or an F, or dropped. A semester's weight is its credits, each counted `1 + 2 × share` times. "Heavy" means heavier than about 5 in 6 of the semesters on UH's own maps.

"Spread out the hard courses" starts from the plan and keeps moving one course, or swapping two, while that evens out the weights and breaks no rule. On 912 generated plans for the first 152 maps this cut heavy semesters from 499 to 106, with the same graduation date every time.

This measures grades, not hours. A small upper-level class can look easier than it is, because the students who reach it are the ones who passed everything before it.

### Transcripts and grades

A transcript is read in the browser with pdf.js and is not sent anywhere. The reader takes the course, credits and grade from each line: failed and dropped courses are left out, courses in progress count as passed for the plan, and a course that is already on the map is not counted twice. Grades stay in the browser's storage and are never part of a shared link.

UH's transcript also names the instructors, the core areas a course counts for, repeats, minors and a second major, and all of it is used. A science lecture and its lab fill one row together, a course that is on a map many times (ensembles, studios) counts each time, and the plan starts after the semester that is in progress. For transfer credit the UH course counts, not the one from the other school.

When a text has no instructors, UH's grade records fill the gap. [`grades.py`](importer/grades.py) writes who taught what and when. In 14,468 of 18,858 course and semester pairs there was one professor, and the site fills in the name. In the rest the student picks one. The records end in Spring 2026.

A grade is compared with the average that professor gave, or the course average when the professor is not known.

The reader was checked line by line against one real UH transcript, which is not in this repo. The tests use made-up ones in the same layout, one for each of the 160 plans. The layout of transfer credit from another college is a guess from how UH prints test credit, and has not been checked on a real one. It also checks itself: when the classes it read do not add up to the GPA and credits the transcript prints, it says so, and any grade can be corrected by hand.

A security policy lets the pages connect to this site only, so a bad package could not quietly send a transcript to another server.

### Tests

The tests build plans for all 160 degrees from 1,920 generated starting points and check every one, before and after spreading: no course before its prerequisites, no semester over the limit, no course in a season it does not run in, nothing missing and nothing repeated.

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
npm run classes       # reads UH's class list again, for new seats (about 25 minutes)
npm run reports       # mistakes students reported on the site
npm run icons         # draws the app icons from the logo in lib/mark.ts
```

### Rebuild the data

```bash
cd importer
pip install -r requirements.txt
sh fetch.sh           # downloads the PDFs and the course data
python build.py       # writes the maps and courses to backend/public/data
python grades.py      # writes the grades, the professors and who taught when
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
  app/                 Pages, share images and the API routes
  components/          The map, the planner and search
  lib/                 Graph, planner, minors, GPA, transcript reader
  lib/catalog/         Search and answers
  public/data/         Generated data
  scripts/             Database loading and the evaluation
```

## Known limits

- Outside COSC and MATH, prerequisites are from 2024-2025. Some will have changed.
- It does not check minimum grades, residency, a college's advanced hours, transfer rules, admission to a college, or seats saved for certain majors.
- Class times and seats are from the day they were saved. A new semester has to be added in `importer/schedule_fetch.py` and `importer/schedule.py` when UH posts it.
- UH's class list doesn't say how attendance, homework or in-person exams work.
- Most maps are for students starting in 2026-2027. Earlier students may follow an older catalog.
- Professor reviews are links to Rate My Professors, because its terms do not allow copying them.
- Music Therapy (B.M.T.) is missing, and Finance has no separate plans for its tracks, because UH's open pages do not list their courses.
- A second major is worked out from its degree map: the core and free electives are left out, since the first major has them. Whether two majors make one degree or two, and how many courses they may share, is UH's call and is not checked.
- A list a student pastes for a minor does not say which courses are required, so the site only counts credits from it.
- Some minor sources are old or have no date. The LGBT Studies and Women's Studies lists are from 2016. The site shows this next to each minor.
- Ask the catalog uses free quotas and allows 20 questions an hour per visitor.

## Credits

Course and grade data from [CougarGrades](https://cougargrades.io). The typeface is [Archivo](https://github.com/Omnibus-Type/Archivo), under the [SIL Open Font License](backend/app/archivo-LICENSE.txt).
