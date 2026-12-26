# CougarDegree

A degree planner for University of Houston students. Live at [cougar-degree.vercel.app](https://cougar-degree.vercel.app/).

![The computer science prerequisite map with six courses marked as passed](docs/map.jpg)

It does three things:

- **Prerequisite map.** Mark the computer science courses you have passed and see which ones you can take next.
- **Ask the catalog.** Ask a computer science or math question and get an answer from the 2026-2027 UH undergraduate catalog, with links to the sections it came from. If the catalog doesn't cover it, the answer is "I don't know".
- **Degree plan.** Pick one of 49 programs and list what you have passed. You get a semester plan that covers the credits you have left.

This started as a hackathon project in 2025. It is not an official UH site, so check any plan with an advisor.

## How the planner works

A language model is good at arranging courses and bad at following every rule, so it only does the arranging. Code does the rest:

1. Gemini gets the courses you still need and returns course codes grouped by semester. Names, credits and prerequisites come from the files in `backend/degrees`.
2. The code removes repeated or invented courses, adds required ones that were left out, and moves any course that comes before its prerequisites.
3. If problems remain, Gemini sees the list and gets one more try.
4. The code adds the missing UH core areas and then free electives until the plan reaches the degree's credit total.
5. Anything still wrong is shown on the page as a warning.

Step 4 exists because most of the degree files list only 39 to 83 of about 120 credits. Before it was added, plans came out short.

## How Ask the catalog works

```mermaid
flowchart TD
    subgraph Setup["Once per catalog year"]
        A[Saved catalog pages] --> B[Split into one chunk<br/>per course or program section]
        B --> C[Gemini embeddings]
        C --> D[(Neon Postgres with pgvector)]
    end
    subgraph Live["Every question"]
        E[Question] --> F[Find course codes in it]
        F --> G[Similarity search,<br/>filtered by course code]
        D --> G
        G --> H{Close enough match?}
        H -- No --> I["I don't know"]
        H -- Yes --> J[Gemini answers from those chunks]
        J -- Not in the chunks --> I
        J --> K[Answer with catalog links]
    end
```

The course code filter matters because embeddings see "COSC 3360" and "COSC 3320" as nearly the same text. When a question names a course, only sections that mention that course are searched.

The model returns source numbers, not links. The server looks up the real link for each number, so a link can't be made up.

The index has 139 sections: COSC and MATH courses, the computer science, math and data science minors, and the computer science and math B.S. degrees.

### Evaluation

The test has 25 questions: 20 that the catalog answers and 5 that it doesn't.

| | Vector search only | With course code filter |
|---|---|---|
| Found at least one needed section | 20/20 | 20/20 |
| Found every needed section | 17/20 | 20/20 |
| Correct answers | 21/25 | 24/25 |
| Said "I don't know" when it should | 5/5 | 5/5 |

The filter helps most with questions like "Which courses require COSC 3360?", where plain vector search missed some of the courses.

Read these numbers with care:

- It is a small test. One question is worth 4 points, and each version ran once.
- Claude helped write the questions and expected answers from the catalog text. A second Gemini model graded the answers, and Claude read through the grades.
- The filter was built before the test. "Vector search only" is the same code with the filter turned off.
- Two expected answers were loosened after a trial run because they asked for details the question didn't. Both columns use the same final answers.
- The second column also returns more sections when a course is named. That did not change the score, but it helps with long lists. For "Which courses require COSC 2436?" the answer went from 2 of 18 courses to 17 of 18.

The questions, answers and grades are in [`backend/rag/eval`](backend/rag/eval).

## Run it locally

You need Node.js 22 or newer, a [Gemini API key](https://aistudio.google.com/apikey) and a [Neon](https://neon.com) Postgres database. The map and the planner work without the database.

```bash
git clone https://github.com/Mahmoud-Badi/CougarDegree.git
cd CougarDegree/backend
npm install
cp .env.example .env
```

Put your keys in `.env`, run `npm start`, and open http://localhost:3001.

UH's catalog text is not in this repo. To fill the database, save the catalog pages from your browser as HTML into `backend/rag/raw`, then run:

```bash
npm run rag:chunk
npm run rag:load
```

### Tests

```bash
npm test
npm run rag:eval -- my-run
```

`npm test` runs the unit tests and needs no keys. `rag:eval` runs the 25 questions and uses your Gemini quota.

### Deploy

The live site runs on Vercel. Import the repo, set the root directory to `backend`, and add `GEMINI_API_KEY` and `DATABASE_URL` (the pooled Neon URL). The build runs the unit tests, so a failing test stops the deploy.

## Project layout

```
backend/
  server.js      Express server and API routes
  public/        The website: plain HTML, CSS and JavaScript, no build step
  services/      Degree planner, plan repair, credit math and rule checks
  degrees/       One JSON file per degree
  rag/           Catalog parsing, search and answers
  rag/eval/      Test questions, eval script and results
```

## Known limits

- Only the computer science and math prerequisites were checked against the 2026-2027 catalog. The other programs still use the hackathon data.
- Some course codes in the Math Data Science, Math Finance and Math Biology files don't match their titles.
- The planner doesn't check rules about advanced hours, grades or residency.
- Plans use fall and spring semesters only.
- The site uses Gemini's free tier, so it can be slow or hit a daily limit.
