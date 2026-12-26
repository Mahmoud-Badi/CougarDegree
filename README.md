# CougarDegree 🎓

**AI-powered degree planning tool for University of Houston students**

CougarDegree is a full-stack web application that leverages Google Gemini AI to help UH students plan their academic journey. By analyzing real UH course data from cougargrades.io, it generates personalized 8-semester degree plans that respect prerequisites, credit requirements, and graduation timelines.

## ✨ Features

- **48+ Degree Programs** - Support for majors across all UH colleges
- **AI-Powered Planning** - Google Gemini 3.5 Flash-Lite generates optimized course sequences
- **Smart Course Distribution** - Balanced semesters with 12-15 credits, max 5 courses each
- **Progress Tracking** - Visual indicators for completed courses
- **Prerequisite Management** - Ensures courses are taken in the correct order
- **Science Integration** - Automatic inclusion of required lab courses
- **Flexible Start Dates** - Plan from any semester (Fall 2024 - Spring 2030)

## 🚀 Getting Started

### Prerequisites

- Node.js (v14 or higher)
- npm
- Google Gemini API key

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/cougardegree.git
   cd cougardegree
   ```

2. **Set up the backend**
   ```bash
   cd backend
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env and add your GEMINI_API_KEY
   ```

4. **Set up the frontend**
   ```bash
   cd ../frontend
   npm install
   ```

### Running the Application

1. **Start the backend server**
   ```bash
   cd backend
   node server.js
   ```
   Backend runs on `http://localhost:3001`

2. **Start the frontend server** (in a new terminal)
   ```bash
   cd frontend
   python3 -m http.server 3000
   ```
   Frontend runs on `http://localhost:3000`

3. **Open your browser**
   Navigate to `http://localhost:3000`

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
- JSON-based course data storage
- CORS & Helmet for security
- Rate limiting

## 📁 Project Structure

```
cougardegree/
├── backend/
│   ├── degrees/          # JSON files for all UH degree programs
│   ├── services/         # Degree planning service & AI integration
│   ├── server.js         # Express server
│   ├── .env             # Environment variables (not tracked)
│   └── package.json
├── frontend/
│   ├── assets/          # Images and static files
│   ├── index.html       # Main HTML file
│   ├── script.js        # Frontend logic
│   ├── styles.css       # Styling
│   └── package.json
└── README.md
```

## 🔐 Security

- API keys stored in environment variables
- `.env` files excluded from version control
- Rate limiting on API endpoints
- Helmet.js for HTTP header security
- Input validation and sanitization

## 🤝 Contributing

This project was created for the [Hackathon Name]. Contributions, issues, and feature requests are welcome!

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
