const fs = require('fs');
const path = require('path');
const validateDegreePlan = require('./validateDegreePlan');
const repairPlan = require('./repairPlan');
const { generateJson } = require('../rag/gemini');
const {
  normalizeCode, completedCredits, missingCore, semestersNeeded, semesterNames,
  findCourseProblems, fillCredits, sumCredits, allCourses, isRequired
} = require('./planCredits');
require('dotenv').config();

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const PLAN_SCHEMA = {
  type: 'OBJECT',
  properties: {
    semesters: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { courses: { type: 'ARRAY', items: { type: 'STRING' } } },
        required: ['courses']
      }
    }
  },
  required: ['semesters']
};

// A course from the degree data, in the format the website uses
const toPlanCourse = (course) => ({
  code: course.id,
  name: course.name,
  credits: course.credits,
  type: course.requirement_type,
  prerequisites: course.prerequisites,
  corequisites: course.corequisites || []
});

class DegreePlanningService {
  constructor() {
    this.degreesPath = path.join(__dirname, '..', 'degrees');
    // load all available degree files dynamically
    this.majorMapping = this.loadAllDegreeFiles();
    // the UH core areas, each with its hours and approved courses
    this.coreAreas = JSON.parse(fs.readFileSync(path.join(this.degreesPath, 'uh_core.json'), 'utf8')).UH_Core_Requirements;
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

      const core = this.coreAreas;
      const completed = [...new Set((currentCourses || []).map(normalizeCode).filter(Boolean))];
      const creditsDone = completedCredits(completed, degreeData.courses);
      const creditsLeft = Math.max(0, degreeData.total_credit_hours - creditsDone);
      const semesterCount = semestersNeeded(degreeData.courses, completed, creditsLeft);
      const names = semesterNames(startSemester || 'Fall 2026', semesterCount);

      // leave room for the core courses that this degree's own list does not cover
      const required = degreeData.courses.filter(isRequired).map(c => c.id);
      const coreGap = 3 * missingCore([...completed, ...required], core).length;

      const creditLimit = creditsLeft - coreGap;

      const prompt = this.buildGeminiPrompt(degreeData, completed, names, creditLimit);
      const check = (result) => [
        ...validateDegreePlan(result.degreePlan, degreeData.courses, completed),
        ...findCourseProblems(result.degreePlan, degreeData.courses, completed)
      ];

      const generate = async (text) => {
        const reply = await this.callGeminiAPI(degreeData, text, names);
        repairPlan(reply.degreePlan, degreeData.courses, { completed, creditLimit, toCourse: toPlanCourse });
        return reply;
      };

      let result = await generate(prompt);
      let warnings = check(result);

      // if the plan breaks a rule, show Gemini its mistakes and let it try once more
      if (warnings.length > 0) {
        console.log(`Plan has ${warnings.length} problems, retrying once:`, warnings);
        try {
          const retry = await generate(this.buildRetryPrompt(prompt, result.degreePlan, warnings));
          const retryWarnings = check(retry);
          if (retryWarnings.length < warnings.length) {
            result = retry;
            warnings = retryWarnings;
          }
        } catch (retryError) {
          console.error('Retry failed, keeping the first plan:', retryError.message);
        }
      }

      fillCredits(result.degreePlan, { core, completed, creditsLeft });
      const planned = sumCredits(allCourses(result.degreePlan));
      if (planned < creditsLeft) {
        warnings.push(`This plan is ${creditsLeft - planned} credits short of the ${degreeData.total_credit_hours} you need`);
      }

      for (const semester of result.degreePlan.semesters) {
        if (semester.totalCredits > 18) warnings.push(`${semester.semesterName} has ${semester.totalCredits} credits, which is a heavy load`);
      }

      result.degreePlan.totalCredits = degreeData.total_credit_hours;
      result.credits = { required: degreeData.total_credit_hours, completed: creditsDone, planned };
      return { ...result, warnings };
      
    } catch (error) {
      console.error('Error in generateDegreePlan:', error.message); // the full axios error contains the API key
      throw new Error(`Failed to generate degree plan: ${error.message}`);
    }
  }

  // call Gemini API to generate degree plan
  async callGeminiAPI(degreeData, prompt, names) {
    try {
      console.log('Calling Gemini API...');
      
      const reply = await generateJson({ model: GEMINI_MODEL, prompt, schema: PLAN_SCHEMA });

      // The model only decides the order. Names, credits and prerequisites come from our data.
      const known = new Map(degreeData.courses.map(c => [c.id, c]));
      const semesters = reply.semesters.slice(0, names.length);
      const degreePlan = {
        major: degreeData.major,
        semesters: names.map((semesterName, i) => ({
          semester: i + 1,
          semesterName,
          courses: (semesters[i]?.courses || []).map(normalizeCode).map(code => {
            const course = known.get(code);
            return course ? toPlanCourse(course) : { code, credits: 0 }; // invented courses are dropped later
          })
        }))
      };

      return {
        degreePlan: degreePlan,
        metadata: {
          generatedAt: new Date().toISOString(),
          aiProvider: 'Google Gemini 3.5 Flash-Lite',
          major: degreeData.major,
          totalSemesters: names.length
        }
      };
      
    } catch (error) {
      console.error('❌ Gemini API error:', error.message);
      throw error;
    }
  }

  // ask Gemini to fix the specific problems found in its first plan
  buildRetryPrompt(prompt, degreePlan, problems) {
    return `${prompt}

**YOUR PREVIOUS PLAN:**
${JSON.stringify({ semesters: degreePlan.semesters.map(s => ({ courses: s.courses.map(c => c.code) })) })}

**PROBLEMS TO FIX:**
${problems.map(p => `- ${p}`).join('\n')}

Return the complete corrected plan in the same JSON format.`;
  }

  // build prompt for Gemini API
  buildGeminiPrompt(degreeData, completed, names, creditLimit) {
    const listed = sumCredits(degreeData.courses.filter(c => !completed.includes(c.id)));
    const perSemester = Math.ceil(Math.min(listed, creditLimit) / names.length);

    return `You are arranging a University of Houston student's remaining courses into semesters.

MAJOR: ${degreeData.major}
SEMESTERS, IN ORDER: ${names.join(', ')}
ALREADY COMPLETED: ${completed.join(', ') || 'none'}

COURSES:
${JSON.stringify(degreeData.courses.filter(c => !completed.includes(c.id)))}

RULES:
1. Use only course ids from COURSES. Never use a course twice.
2. Include every course whose requirement_type does not contain "Elective" or "Sequence".
3. Then add electives until the total is as close to ${creditLimit} credits as possible, without going over. Other core courses and free electives are added later, so do not make up courses to fill space.
4. Put each course's "prerequisites" in an earlier semester, never the same one. A list inside "prerequisites" means any one of those courses is enough. Put its "corequisites" in the same semester or an earlier one.
5. Spread courses evenly: about ${perSemester} credits per semester, never more than 16 credits or 5 courses. No semester may be empty.
6. Mix core courses with major courses, and put lower level courses first.

Return exactly ${names.length} semesters, in order, as JSON:
{"semesters": [{"courses": ["ENGL 1301", "MATH 2413"]}]}`;
  }

  // generate a template-based degree plan (working solution)
  generateTemplatePlan(degreeData, currentCourses, startSemester) {
    console.log('📋 Generating template-based degree plan...');
    
    // get all courses organized by type
    const coreCourses = degreeData.courses.filter(c => c.requirement_type === 'Core');
    const majorCourses = degreeData.courses.filter(c => 
      c.requirement_type === 'Major Core' || c.requirement_type === 'Major Prerequisites'
    );
    const electiveCourses = degreeData.courses.filter(c => 
      c.requirement_type === 'Major Electives' || c.requirement_type?.includes('Elective')
    );
    
    // add science courses from UH core
    const scienceCourses = this.uhCoreCourses?.science || [];
    console.log(`🧪 Including ${scienceCourses.length} science courses`);
    
    // track used courses
    const usedCourseIds = new Set();
    
    // generate semester names based on start semester
    const semesterNames = this.generateSemesterNames(startSemester || 'Fall 2025');
    
    // create 8 semesters
    const semesters = [];
    
    for (let i = 0; i < 8; i++) {
      const semesterNumber = i + 1;
      const semesterName = semesterNames[i];
      
      // select courses for this semester
      const semesterCourses = this.selectCoursesForSemester(
        semesterNumber, 
        coreCourses, 
        majorCourses,
        electiveCourses,
        scienceCourses,
        degreeData.courses,
        usedCourseIds
      );
      
      // Courses are already marked as used in addCourse function
      
      const totalCredits = semesterCourses.reduce((sum, course) => sum + course.credits, 0);
      
      semesters.push({
        semester: semesterNumber,
        semesterName: semesterName,
        totalCredits: totalCredits,
        courses: semesterCourses.map(course => ({
          code: course.id,
          name: course.name,
          credits: course.credits,
          type: course.requirement_type,
          prerequisites: course.prerequisites || []
        }))
      });
    }
    
    return {
      degreePlan: {
        major: degreeData.major,
        totalCredits: degreeData.total_credit_hours,
        semesters: semesters
      },
      metadata: {
        generatedAt: new Date().toISOString(),
        aiProvider: 'CougarDegree AI',
        major: degreeData.major,
        totalSemesters: 8
      }
    };
  }

  // select courses for a specific semester
  selectCoursesForSemester(semesterNumber, coreCourses, majorCourses, electiveCourses, scienceCourses, allCourses, usedCourseIds) {
    const courses = [];
    let totalCredits = 0;
    const minCredits = 12;
    const targetCredits = 15;
    const maxCourses = 7; // Limit to 7 courses per semester
    
    // helper to check if course is available
    const isAvailable = (course) => !usedCourseIds.has(course.id);
    
    // Helper to check if prerequisites are satisfied
    const prerequisitesSatisfied = (course) => {
      const needed = [...(course.prerequisites || []), ...(course.corequisites || [])];
      // a list inside prerequisites means any one of those courses is enough
      return needed.every(prereq => [].concat(prereq).some(id => usedCourseIds.has(id)));
    };
    
    // Helper to check if we can add more courses
    const canAddMore = () => courses.length < maxCourses && totalCredits < targetCredits;
    
    // Helper to add course if possible
    const addCourse = (course) => {
      if (course && isAvailable(course) && prerequisitesSatisfied(course) && 
          canAddMore() && totalCredits + course.credits <= targetCredits) {
        courses.push(course);
        totalCredits += course.credits;
        usedCourseIds.add(course.id); // Mark as used immediately
        return true;
      }
      return false;
    };
    
    // Semester 1: Foundation courses
    if (semesterNumber === 1) {
      addCourse(coreCourses.find(c => c.id === 'ENGL 1301'));
      addCourse(coreCourses.find(c => c.id === 'HIST 1301'));
      addCourse(allCourses.find(c => c.id === 'MATH 2413'));
      addCourse(allCourses.find(c => c.id === 'COSC 1336'));
    }
    
    // semester 2: continue foundation
    else if (semesterNumber === 2) {
      addCourse(coreCourses.find(c => c.id === 'ENGL 1302'));
      addCourse(coreCourses.find(c => c.id === 'HIST 1302'));
      addCourse(coreCourses.find(c => c.id === 'GOVT 2305'));
      addCourse(allCourses.find(c => c.id === 'COSC 1437'));
    }
    
    // Semester 3: Core + Math + Science
    else if (semesterNumber === 3) {
      addCourse(coreCourses.find(c => c.id === 'GOVT 2306'));
      addCourse(allCourses.find(c => c.id === 'MATH 2414'));
      addCourse(allCourses.find(c => c.id === 'MATH 2318'));
      addCourse(scienceCourses.find(c => c.id === 'PHYS 1301'));
    }
    
    // Semester 4: Science lab + Math + CS courses
    else if (semesterNumber === 4) {
      addCourse(scienceCourses.find(c => c.id === 'PHYS 1101'));
      addCourse(allCourses.find(c => c.id === 'MATH 2305'));
      addCourse(allCourses.find(c => c.id === 'COSC 2436'));
      addCourse(allCourses.find(c => c.id === 'COSC 2425'));
    }
    
    // Semester 5: More science + Math + CS courses
    else if (semesterNumber === 5) {
      addCourse(scienceCourses.find(c => c.id === 'PHYS 1302'));
      addCourse(scienceCourses.find(c => c.id === 'PHYS 1102'));
      addCourse(allCourses.find(c => c.id === 'MATH 3339'));
      addCourse(allCourses.find(c => c.id === 'COSC 3320'));
      // Add chemistry courses to reach 120 credits
      addCourse(scienceCourses.find(c => c.id === 'CHEM 1331'));
    }
    
    // Semester 6: Advanced CS courses + Science
    else if (semesterNumber === 6) {
      addCourse(allCourses.find(c => c.id === 'COSC 3336'));
      addCourse(allCourses.find(c => c.id === 'COSC 3340'));
      addCourse(allCourses.find(c => c.id === 'COSC 3360'));
      addCourse(allCourses.find(c => c.id === 'COSC 3380'));
      // Add more science courses
      addCourse(scienceCourses.find(c => c.id === 'CHEM 1111'));
      // Add biology courses
      addCourse(scienceCourses.find(c => c.id === 'BIOL 1306'));
      addCourse(scienceCourses.find(c => c.id === 'BIOL 1106'));
    }
    
    // Semester 7: Software Engineering courses + Science
    else if (semesterNumber === 7) {
      addCourse(allCourses.find(c => c.id === 'COSC 4351'));
      addCourse(allCourses.find(c => c.id === 'COSC 4353'));
      addCourse(allCourses.find(c => c.id === 'COSC 4354'));
      // Add more science courses
      addCourse(scienceCourses.find(c => c.id === 'CHEM 1332'));
      addCourse(scienceCourses.find(c => c.id === 'CHEM 1112'));
      // Add biology courses that require BIOL 1306
      addCourse(scienceCourses.find(c => c.id === 'BIOL 1307'));
      addCourse(scienceCourses.find(c => c.id === 'BIOL 1107'));
    }
    
    // Semester 8: Remaining electives and capstone + Science
    else if (semesterNumber === 8) {
      const availableElectives = electiveCourses.filter(c => isAvailable(c) && prerequisitesSatisfied(c));
      for (const elective of availableElectives) {
        addCourse(elective);
      }
      
      // Add any remaining science courses
      const remainingScience = scienceCourses.filter(c => isAvailable(c) && prerequisitesSatisfied(c));
      for (const course of remainingScience) {
        addCourse(course);
      }
      
      // If still below minimum, add any remaining courses
      if (totalCredits < minCredits) {
        const remainingCourses = allCourses.filter(c => isAvailable(c) && prerequisitesSatisfied(c));
        for (const course of remainingCourses) {
          addCourse(course);
          if (totalCredits >= minCredits) break;
        }
      }
    }
    
    // Fill with any remaining courses if below minimum credits
    if (totalCredits < minCredits) {
      const remainingCourses = allCourses.filter(c => isAvailable(c) && prerequisitesSatisfied(c));
      for (const course of remainingCourses) {
        if (totalCredits >= minCredits) break;
        addCourse(course);
      }
    }
    
    return courses;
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