const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const degreePlanningService = require('./services/degreePlanningService');
const { answerQuestion } = require('./rag/answerQuestion');

const app = express();
const PORT = process.env.PORT || 3001;

// The website itself (on Vercel, files in public/ are served by the CDN instead)
app.use(express.static(path.join(__dirname, 'public')));

// Behind Vercel's proxy, use the visitor's real IP address for rate limiting
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'CougarDegree Backend'
  });
});

// Degree planning endpoints
app.post('/api/degree-plan', async (req, res) => {
  try {
    const { major, credits, preferences, currentCourses, startSemester } = req.body;
    
    // Validate required fields
    if (!major) {
      return res.status(400).json({ 
        error: 'Major is required' 
      });
    }

    const degreePlan = await degreePlanningService.generateDegreePlan({
      major,
      credits: credits || 120,
      preferences: preferences || {},
      currentCourses: currentCourses || [],
      startSemester: startSemester || 'Fall 2026'
    });

    res.json({
      success: true,
      data: degreePlan,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error generating degree plan:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate degree plan',
      message: error.message
    });
  }
});

// Get available majors
app.get('/api/majors', (req, res) => {
  const majors = degreePlanningService.getAvailableMajors();
  
  res.json({
    success: true,
    data: majors
  });
});

// The CS and math courses of the CS degree, for the prerequisite map
app.get('/api/map', (req, res) => {
  const { courses } = degreePlanningService.loadDegreeData('B.S. in Computer Science');
  res.json({ success: true, data: courses.filter(c => /^(COSC|MATH) /.test(c.id)) });
});

// The approved courses for every UH core area
app.get('/api/core', (req, res) => {
  const areas = Object.entries(degreePlanningService.coreAreas).map(([id, { courses }]) => [
    id, courses.map(({ code, title }) => ({ code, title }))
  ]);
  res.json({ success: true, data: Object.fromEntries(areas) });
});

// Answer a question from the UH catalog, with links to the sections used
app.post('/api/ask', async (req, res) => {
  const { question } = req.body;
  if (typeof question !== 'string' || !question.trim() || question.length > 500) {
    return res.status(400).json({ success: false, error: 'Question must be 1 to 500 characters' });
  }

  try {
    const { answered, answer, citations } = await answerQuestion(question.trim());
    res.json({ success: true, data: { answered, answer, citations } });
  } catch (error) {
    console.error('Ask the Catalog failed:', error.message);
    res.status(500).json({ success: false, error: 'Something went wrong. Please try again in a minute.' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 CougarDegree Backend running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🎓 Degree planning: http://localhost:${PORT}/api/degree-plan`);
});

module.exports = app;
