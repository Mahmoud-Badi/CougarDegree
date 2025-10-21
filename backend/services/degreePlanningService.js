const axios = require('axios');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

class DegreePlanningService {
  constructor() {
    this.degreesPath = path.join(__dirname, '..', 'degrees');
    // load all available degree files dynamically
    this.majorMapping = this.loadAllDegreeFiles();
    // load UH core courses
    this.uhCoreCourses = this.loadUHCoreCourses();
    console.log(`Loaded ${Object.keys(this.majorMapping).length} degree programs`);
  }

  // load all degree files from the degrees directory
  loadAllDegreeFiles() {
    try {
      const files = fs.readdirSync(this.degreesPath);
      const degreeFiles = files.filter(f => f.endsWith('.json') && f !== 'uh_core.json');
      
      const mapping = {};
      degreeFiles.forEach(filename => {
        try {
          const filePath = path.join(this.degreesPath, filename);
          const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
          if (data.major) {
            mapping[data.major] = filename;
          }
        } catch (error) {
          console.error(`Error loading ${filename}:`, error.message);
        }
      });
      
      return mapping;
    } catch (error) {
      console.error('Error loading degree files:', error);
      return {
        'B.S. in Computer Science': 'cosc_bs.json',
        'B.S. in Computer Information Systems': 'cis_bs.json',
        'B.S. in Physics': 'phys_bs.json',
        'B.S. in Mathematics': 'math_bs.json',
        'B.S. in Chemistry': 'chem_bs.json'
      };
    }
  }

  // load UH core courses from uh_core.json
  loadUHCoreCourses() {
    try {
      const filePath = path.join(this.degreesPath, 'uh_core.json');
      const data = fs.readFileSync(filePath, 'utf8');
      
      // try to parse JSON
      let coreData;
      try {
        coreData = JSON.parse(data);
      } catch (parseError) {
        console.log('⚠️ JSON parse error, using fallback science courses');
        return this.getFallbackScienceCourses();
      }
      
      // extract science courses
      const scienceCourses = [];
      if (coreData.UH_Core_Requirements?.Life_and_Physical_Sciences?.courses) {
        coreData.UH_Core_Requirements.Life_and_Physical_Sciences.courses.forEach(course => {
          scienceCourses.push({
            id: course.code,
            name: course.title,
            credits: course.credits,
            requirement_type: 'Science',
            level: parseInt(course.code.match(/\d{4}/)?.[0] || '1000'),
            prerequisites: []
          });
        });
      }
      
      if (scienceCourses.length === 0) {
        console.log('No science courses found, using fallback');
        return this.getFallbackScienceCourses();
      }
      
      console.log(`📚 Loaded ${scienceCourses.length} science courses from UH core`);
      return { science: scienceCourses };
    } catch (error) {
      console.error('Error loading UH core courses:', error.message);
      return this.getFallbackScienceCourses();
    }
  }

  // get fallback science courses if JSON fails
  getFallbackScienceCourses() {
    const scienceCourses = [
      { id: 'PHYS 1301', name: 'General Physics I', credits: 3, requirement_type: 'Science', level: 1301, prerequisites: [] },
      { id: 'PHYS 1101', name: 'General Physics I Lab', credits: 1, requirement_type: 'Science', level: 1101, prerequisites: ['PHYS 1301'] },
      { id: 'PHYS 1302', name: 'General Physics II', credits: 3, requirement_type: 'Science', level: 1302, prerequisites: ['PHYS 1301'] },
      { id: 'PHYS 1102', name: 'General Physics II Lab', credits: 1, requirement_type: 'Science', level: 1102, prerequisites: ['PHYS 1302'] },
      { id: 'CHEM 1331', name: 'General Chemistry I', credits: 3, requirement_type: 'Science', level: 1331, prerequisites: [] },
      { id: 'CHEM 1111', name: 'General Chemistry I Lab', credits: 1, requirement_type: 'Science', level: 1111, prerequisites: [] },
      { id: 'CHEM 1332', name: 'General Chemistry II', credits: 3, requirement_type: 'Science', level: 1332, prerequisites: ['CHEM 1331'] },
      { id: 'CHEM 1112', name: 'General Chemistry II Lab', credits: 1, requirement_type: 'Science', level: 1112, prerequisites: ['CHEM 1331'] },
      { id: 'BIOL 1306', name: 'Biology for Science Majors I', credits: 3, requirement_type: 'Science', level: 1306, prerequisites: [] },
      { id: 'BIOL 1106', name: 'Biology for Science Majors I Lab', credits: 1, requirement_type: 'Science', level: 1106, prerequisites: [] },
      { id: 'BIOL 1307', name: 'Biology for Science Majors II', credits: 3, requirement_type: 'Science', level: 1307, prerequisites: ['BIOL 1306'] },
      { id: 'BIOL 1107', name: 'Biology for Science Majors II Lab', credits: 1, requirement_type: 'Science', level: 1107, prerequisites: ['BIOL 1306'] }
    ];
    console.log(`📚 Using ${scienceCourses.length} fallback science courses`);
    return { science: scienceCourses };
  }

  // generate a degree plan using Gemini AI
  async generateDegreePlan({ major, credits, preferences, currentCourses, startSemester }) {
    try {
      console.log(`🎓 Generating degree plan for ${major} using Gemini AI...`);
      
      // load the degree data for this major
      const degreeData = this.loadDegreeData(major);
      if (!degreeData) {
        throw new Error(`No degree data found for ${major}`);
      }

      // call Gemini API to generate the degree plan
      return await this.callGeminiAPI(degreeData, currentCourses, startSemester);
      
    } catch (error) {
      console.error('Error in generateDegreePlan:', error);
      throw new Error(`Failed to generate degree plan: ${error.message}`);
    }
  }

  // call Gemini API to generate degree plan
  async callGeminiAPI(degreeData, currentCourses, startSemester) {
    try {
      console.log('Calling Gemini API...');
      
      // build the prompt
      const prompt = this.buildGeminiPrompt(degreeData, currentCourses, startSemester);
      
      const response = await axios.post(
        GEMINI_URL,
        {
          contents: [{
            parts: [{
              text: prompt
            }]
          }],
          generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 8192,
          }
        },
        {
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 120000 // 2 minute timeout
        }
      );

      // parse the response
      const aiText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!aiText) {
        throw new Error('No response from Gemini API');
      }

      console.log('Received response from Gemini');
      
      // extract JSON from response (remove markdown code blocks if present)
      let jsonText = aiText.trim();
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?$/g, '');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/```\n?/g, '');
      }
      
      // Parse the JSON response
      const degreePlan = JSON.parse(jsonText);
      
      return {
        degreePlan: degreePlan,
        metadata: {
          generatedAt: new Date().toISOString(),
          aiProvider: 'Google Gemini 2.5 Flash',
          major: degreeData.major,
          totalSemesters: 8
        }
      };
      
    } catch (error) {
      console.error('❌ Gemini API error:', error.message);
      throw error;
    }
  }

  // build prompt for Gemini API
  buildGeminiPrompt(degreeData, currentCourses, startSemester) {
    const scienceCourses = this.uhCoreCourses?.science || [];
    
    const prompt = `You are a University of Houston academic advisor AI. Generate an 8-semester degree plan for a student.

**DEGREE INFORMATION:**
- Major: ${degreeData.major}
- Total Credits Required: ${degreeData.total_credit_hours}
- Start Semester: ${startSemester || 'Fall 2025'}

**AVAILABLE COURSES:**
${JSON.stringify(degreeData.courses, null, 2)}

**SCIENCE COURSES (from UH Core):**
${JSON.stringify(scienceCourses, null, 2)}

**COMPLETED COURSES:**
${currentCourses && currentCourses.length > 0 ? JSON.stringify(currentCourses) : 'None'}

**REQUIREMENTS:**
1. Generate EXACTLY 8 semesters
2. Each semester must have 12-15 credit hours
3. Maximum 5 courses per semester
4. Include prerequisite courses before advanced courses
5. Balance difficulty across semesters
6. Include science courses (Physics/Chemistry) in semesters 2-4
7. Do NOT include any courses from the completed list
8. Generate semester names starting from "${startSemester || 'Fall 2025'}" (alternating Fall/Spring)

**OUTPUT FORMAT (STRICT JSON):**
{
  "major": "${degreeData.major}",
  "totalCredits": ${degreeData.total_credit_hours},
  "semesters": [
    {
      "semester": 1,
      "semesterName": "Fall 2025",
      "totalCredits": 15,
      "courses": [
        {
          "code": "ENGL 1301",
          "name": "First Year Writing I",
          "credits": 3,
          "type": "Core",
          "prerequisites": []
        }
      ]
    }
  ]
}

Generate the complete 8-semester plan now:`;
    
    return prompt;
  }


  // load degree data from JSON file
  loadDegreeData(major) {
    try {
      const filename = this.majorMapping[major];
      if (!filename) {
        console.log(`No mapping found for ${major}, available majors:`, Object.keys(this.majorMapping));
        return null;
      }

      const filePath = path.join(this.degreesPath, filename);
      console.log(`📂 Loading degree data from: ${filePath}`);
      
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error(`Error loading degree data for ${major}:`, error);
      return null;
    }
  }

  // generate semester names based on start semester
  generateSemesterNames(startSemester) {
    // parse the start semester (e.g., "Fall 2025")
    const [season, yearStr] = startSemester.split(' ');
    let year = parseInt(yearStr);
    let isFall = season.toLowerCase() === 'fall';
    
    const semesterNames = [];
    
    for (let i = 0; i < 8; i++) {
      if (isFall) {
        semesterNames.push(`Fall ${year}`);
        isFall = false; // next is spring
      } else {
        semesterNames.push(`Spring ${year + 1}`);
        isFall = true; // next is fall
        year++; // increment year after spring
      }
    }
    
    return semesterNames;
  }

  // get list of available majors
  getAvailableMajors() {
    return Object.keys(this.majorMapping);
  }
}

module.exports = new DegreePlanningService();