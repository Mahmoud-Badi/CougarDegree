/** A made-up student, so anyone can see the grades page without a transcript */
export const EXAMPLE_MAJOR = 'computer-science-bs';
export const EXAMPLE = `
Transfer Credit from Houston Community College
ENGL 1301 First Year Writing I 3.000 3.000 A
HIST 1301 The U.S. to 1877 3.000 3.000 B
Beginning of Undergraduate Record
Fall Semester 2024
COSC 1336 Computer Science & Programming 3.000 3.000 A
MATH 2413 Calculus I 4.000 4.000 B-
ENGL 1302 First Year Writing II 3.000 3.000 A-
GOVT 2306 US & Texas Constitution & Politics 3.000 3.000 B+
Spring Semester 2025
COSC 1437 Introduction to Programming 4.000 4.000 A-
MATH 2414 Calculus II 4.000 0.000 D+
PHYS 2325 University Physics I 3.000 0.000 W
HIST 1302 The U.S. Since 1877 3.000 3.000 B
Fall Semester 2025
COSC 2436 Programming & Data Structures 4.000 4.000 B
COSC 2425 Computer Organization 4.000 4.000 B+
MATH 2305 Discrete Mathematics 3.000 3.000 A-
GOVT 2305 US Government 3.000 3.000 A
Spring Semester 2026
COSC 3320 Algorithms & Data Structures 3.000 3.000 B
COSC 4351 Software Engineering 3.000 3.000 B-
MATH 2318 Linear Algebra 3.000 3.000 B
PSYC 2301 Introduction to Psychology 3.000 3.000 A
Fall Semester 2026
COSC 3360 Operating Systems 3.000 0.000
COSC 3340 Automata & Computability 3.000 0.000
MATH 3339 Statistics for the Sciences 3.000 0.000
`;

/** Who the made-up student says they had. Real names from UH's records for those semesters. */
export const EXAMPLE_PROFESSORS: Record<string, string> = {
  'COSC 1336|Fall 2024': 'Jaspal Subhlok',
  'COSC 1437|Spring 2025': 'Carlos Rincon Castro',
  'MATH 2414|Spring 2025': 'Blerina Xhabli',
  'COSC 2436|Fall 2025': 'Nouhad Rizk',
  'COSC 2425|Fall 2025': 'Pranav Mantini',
  'COSC 3320|Spring 2026': 'Gopal Pandurangan'
};
