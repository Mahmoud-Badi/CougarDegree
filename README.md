# CougarDegree 🎓

**AI-powered degree planning tool for University of Houston students**

**Try it: [cougar-degree.vercel.app](https://cougar-degree.vercel.app/)**

CougarDegree is a full-stack web application that leverages Google Gemini AI to help UH students plan their academic journey. By analyzing real UH course data from cougargrades.io, it generates personalized 8-semester degree plans that respect prerequisites, credit requirements, and graduation timelines.

## ✨ Features

- **Ask the Catalog** - Answers computer science and math questions from the UH catalog, with links to the exact sections
- **48+ Degree Programs** - Support for majors across all UH colleges
- **AI-Powered Planning** - Google Gemini 3.5 Flash-Lite generates optimized course sequences
- **Smart Course Distribution** - Balanced semesters with 12-15 credits, max 5 courses each
- **Progress Tracking** - Visual indicators for completed courses
- **Prerequisite Management** - Ensures courses are taken in the correct order
- **Science Integration** - Automatic inclusion of required lab courses
- **Flexible Start Dates** - Plan from any semester (Fall 2024 - Spring 2030)

## 🔎 Ask the Catalog

Students can ask things like "Can I take COSC 3360 before 3320?" or "What counts toward the math minor?" The answer comes only from the 2026-2027 UH undergraduate catalog and links to the sections it used. If the catalog pages don't cover the question, it says "I don't know" instead of guessing.

It covers COSC and MATH courses, the CS, math and data science minors, and the CS and math B.S. degrees (139 sections in total).

### Architecture

```mermaid
flowchart TD
    subgraph Setup["Setup (run once per catalog year)"]
        A[Saved UH catalog pages] --> B[Clean and split:<br/>one chunk per course or program section]
        B --> C[Gemini embeddings]
        C --> D[(Neon Postgres + pgvector)]
    end
    subgraph Live["Every question"]
        E[Student question] --> F[Find course codes]
        F --> G[Similarity search,<br/>filtered by course code]
        D --> G
        G --> H{Close enough match?}
        H -- No --> I["I don't know"]
        H -- Yes --> J[Gemini answers from those chunks only]
        J -- Not in the chunks --> I
        J --> K[Answer with catalog links]
    end
```

- **Course code filter:** embeddings treat COSC 3360 and COSC 3320 as nearly the same text. When a question names a course, the search only looks at sections about that course or mentioning it.
- **Two chances to say "I don't know":** once if no section is similar enough, and again if the model finds no answer in the sections.
- **No made-up links:** the model only returns source numbers. The server looks up the real links.

### Evaluation

25 test questions: 20 the catalog can answer and 5 it can't. I compared plain vector search with the final version, which adds the course code filter and returns more sections when a course is named.

| | Vector search only | Final version |
|---|---|---|
| Found at least one needed section | 20/20 | 20/20 |
| Found every needed section | 17/20 | **20/20** |
| Correct answers | 21/25 (84%) | **24/25 (96%)** |
| Said "I don't know" when it should | 5/5 | 5/5 |

The gain comes from questions like "Which courses require COSC 3360?", where plain vector search missed some of the courses.

What these numbers don't show:

- The test is small. One question is worth 4 points, and each version was run once.
- The questions and expected answers were drafted with an AI assistant (Claude) from the catalog text. A second Gemini model graded the answers, and Claude read through the grades.
- The filter was built before the test, so "vector search only" is the final code's search with the filter turned off, not an older release.
- After a first trial run, two expected answers were loosened because they required details the question didn't ask for. Both versions in the table use the same final answers.
- Returning more sections did not change the score. It was added for long lists: for "Which courses require COSC 2436?" the answer went from 2 of 18 courses to 17 of 18, so very long lists can still miss one.

Questions, answers and grades are in [`backend/rag/eval`](backend/rag/eval).

## 🚀 Getting Started

You need Node.js 22 or higher, a Google Gemini API key, and a Neon Postgres database (for Ask the Catalog).

```bash
git clone https://github.com/Mahmoud-Badi/CougarDegree.git
cd CougarDegree/backend
npm install
cp .env.example .env   # then add your keys
npm start
```

Open `http://localhost:3001`. The same server runs the website and the API.

### Load the catalog

UH's catalog text is not included in this repo. Save the catalog pages from your browser as HTML into `backend/rag/raw/`, then run:

```bash
npm run rag:chunk   # split the pages into chunks
npm run rag:load    # embed them and store them in Neon
```

### Test

```bash
npm test                      # unit tests
npm run rag:eval -- my-run    # the 25-question evaluation (uses your Gemini quota)
```

### Deploy on Vercel

Import the repo, set **Root Directory** to `backend`, and add `GEMINI_API_KEY` and `DATABASE_URL` (the pooled Neon URL) as environment variables.

## 📚 How It Works

1. **Select Your Major** - Choose from 48+ UH degree programs
2. **Set Start Semester** - Pick when you began or will begin
3. **Input Completed Courses** - List any classes you've already taken (optional)
4. **Generate Plan** - AI creates an optimized 8-semester schedule
5. **Review & Export** - View your personalized degree plan

## 🎯 Assumptions

- **Timeline**: 4-year graduation (8 semesters)
- **Enrollment**: Full-time student status
- **Schedule**: Fall/Spring semesters only (no summer)
- **Credits**: 12-15 credit hours per semester
- **Course Load**: Maximum 5 courses per semester

## 🛠️ Technology Stack

**Frontend:**
- HTML5, CSS3, JavaScript (ES6+)
- Responsive design
- Fetch API for backend communication

**Backend:**
- Node.js with Express.js
- Google Gemini 3.5 Flash-Lite API
- Neon Postgres with pgvector for catalog search
- JSON files for degree programs
- CORS & Helmet for security
- Rate limiting

## 📁 Project Structure

```
CougarDegree/
├── backend/
│   ├── public/           # The website (HTML, CSS, JavaScript)
│   ├── degrees/          # JSON files for all UH degree programs
│   ├── services/         # Degree planning and plan validation
│   ├── rag/              # Ask the Catalog: parsing, search, answers
│   │   └── eval/         # Test questions, eval script and results
│   ├── db.js             # Database connection
│   └── server.js         # Express server
└── README.md
```

## 🔐 Security

- API keys stored in environment variables
- `.env` files excluded from version control
- Rate limiting on API endpoints
- Helmet.js for HTTP header security
- Input validation and sanitization

## 🤝 Contributing

This project started at a hackathon. Contributions, issues, and feature requests are welcome!

## 📝 License

This project is open source. See the LICENSE file for details.

## 🙏 Acknowledgments

- **University of Houston** - Course data and degree requirements
- **CougarGrades.io** - Public UH course information
- **Google Gemini** - AI-powered degree plan generation

## 📧 Contact

For questions or feedback, please open an issue on GitHub.

---

**Built with ❤️ for UH Coogs**
