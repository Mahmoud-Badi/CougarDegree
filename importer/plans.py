"""Degrees in UH's 2026-2027 list that have no 2026-2027 four-year map. They are typed in from the
college's own degree plan. Each row: credits | code column | title column, as in corrections.py."""

UH = "https://www.uh.edu/"
PLANS = [
    {
        "degree": "B.Arch.", "major": "Architecture", "track": "", "college": "Architecture and Design",
        "department": "Gerald D. Hines College of Architecture and Design", "credits": 160, "year": "2022",
        "url": UH + "architecture/programs/undergraduate-programs/architecture/barch-2022-plan.pdf",
        "note": "A five-year degree. The first English and math courses have to be done by the end of the first spring to start the second-year studio. This is the newest plan the college has posted, so ask your advisor what changed since.",
        "semesters": [
            (17, ["3|ARCH 1358|Introduction to Design Culture", "5|ARCH 1500|Design Studio I", "3|ENGL 1301|First Year Writing I", "3|MATH 1314|College Algebra", "3|HIST 1301|The U.S. to 1877"]),
            (16, ["2|ARCH 1210|Introduction to Design Media", "5|ARCH 1501|Design Studio II", "3|ENGL 1302|First Year Writing II", "3|MATH 2312|Precalculus", "3|HIST 1302|The U.S. Since 1877"]),
            (17, ["5|ARCH 2500|Design Studio III", "3|ARCH 2327|Technology 1", "3|ARCH 2350|Survey of Architectural History I", "3|PHYS 1301|College Physics I", "3|CORE|Language, Philosophy & Culture"]),
            (17, ["5|ARCH 2501|Design Studio IV", "3|ARCH 2328|Technology 2", "3|ARCH 2351|Survey of Architectural History II", "3||ARCH Elective", "3|PHYS 1302|College Physics II"]),
            (16, ["5|ARCH 3500|Design Studio V", "3|ARCH 3327|Technology 3", "2|ARCH 3230|Programming and Building Regulations", "3||ARCH History Elective", "3|GOVT 2306|U.S. and Texas Constitutions and Politics"]),
            (17, ["5|ARCH 3501|Design Studio VI", "3|ARCH 3328|Technology 4", "3|GOVT 2305|U.S. Government", "3|CORE|Social & Behavioral Sciences", "3||Approved Elective"]),
            (14, ["5|ARCH 4510|Comprehensive Studio", "3|ARCH 4373|Urban Environments", "3|ARCH 4327|Technology 5", "3||ARCH History Elective"]),
            (15, ["5|ARCH 5500|Design Studio VIII", "3|ARCH 4328|Technology 6, Practice", "3||ARCH Elective", "4||Free Elective"]),
            (14, ["5||Design Studio IX (ARCH 5500 again)", "3||ARCH Research Elective", "3|CORE|Writing in the Disciplines", "3||Free Elective"]),
            (17, ["5||Design Studio X (ARCH 5500 again)", "3||Interdisciplinary Elective", "3||Approved Integrative Course, 3000 level or higher", "3||Free Elective", "3||Free Elective"]),
        ],
    },
    {
        "degree": "B.S.", "major": "Multidisciplinary Engineering", "track": "", "college": "Engineering",
        "department": "Cullen College of Engineering", "credits": 123, "year": "2026-2027",
        "url": "https://www.egr.uh.edu/academics/undergraduate-programs/multidisciplinary-engineering/degree-plan",
        "note": "You pick two groups of courses, called stacks. UH's page lists which courses belong to each stack.",
        "semesters": [
            (15, ["1|ENGI 1100|Introduction to Engineering", "3|CHEM 1311|Fundamentals of Chemistry", "1|CHEM 1111|Fundamentals of Chemistry Laboratory", "3|ENGL 1301|First Year Writing I", "4|MATH 2413|Calculus I", "3|GOVT 2305|U.S. Government"]),
            (17, ["3|CHEM 1312|Fundamentals of Chemistry 2", "1|CHEM 1112|Fundamentals of Chemistry Laboratory", "3|ENGI 1331|Computing and Problem Solving for Engineers", "3|ENGL 1302|First Year Writing II", "4|MATH 2414|Calculus II", "3|PHYS 2325|University Physics I"]),
            (16, ["3|GOVT 2306|U.S. and Texas Constitution and Politics", "4|MATH 2415|Calculus III", "3|PHYS 2326 or CHEM 2323|University Physics II or Organic Chemistry I", "3||Engineering Fundamentals Elective", "3||Engineering Fundamentals Elective"]),
            (15, ["3|ENGI 2304|Engineering Technical Communications", "3|MATH 3321 or CHEE 3321|Engineering Mathematics or Analytical Methods for Chemical Engineers", "3|MECE 2334|Thermodynamics I", "3|CORE|American History", "3||Stack 1 course"]),
            (15, ["3|ENGI 3301|Engineering Problem Solving Using AI", "3|CORE|Language, Philosophy & Culture", "3|CORE|American History", "3||Stack 1 course", "3||Stack 1 course"]),
            (15, ["3|CORE|Creative Arts", "3||Stack 1 course", "3||Stack 1 course", "3||Stack 1 course", "3||Stack 1 course"]),
            (15, ["3|CORE|Social & Behavioral Sciences", "3||Stack 2 course", "3||Stack 2 course", "3||Stack 2 course", "3|MDE 4301|Multidisciplinary Capstone 1"]),
            (15, ["3||Stack 2 course", "3||Stack 2 course", "3||Stack 2 course", "3||Stack 2 course", "3|MDE 4302|Multidisciplinary Capstone 2"]),
        ],
    },
    {
        "degree": "B.S.N.", "major": "Nursing", "track": "Second Degree", "college": "Nursing",
        "department": "Andy & Barbara Gessner College of Nursing", "credits": 60, "year": "2023-2024",
        "url": UH + "nursing/academics/undergraduate-programs/second-degree-bsn/plan-and-schedule/university-of-houston-college-of-nursing-second-degree-bsn-degree-plan.pdf",
        "entry": "For students who already have a bachelor's degree.",
        "note": "These are the 60 nursing credits. The other 60 are core courses and prerequisites you finish before you start, including anatomy and physiology, microbiology, nutrition and statistics.",
        "seasons": ["Spring", "Summer", "Fall"],
        "semesters": [
            (20, ["2|NURS 3230|", "2|NURS 3247|", "4|NURS 3440|", "6|NURS 3631|", "6|NURS 3633|"]),
            (20, ["2|NURS 4212 or NURS 4216 or NURS 4297|Nursing Elective", "3|NURS 3337|", "6|NURS 3634|", "6|NURS 3636|", "3|NURS 4322|"]),
            (20, ["7|NURS 3737|", "7|NURS 3735|", "3|NURS 4312|", "3|NURS 4314|"]),
        ],
    },
    {
        "degree": "B.S.N.", "major": "Nursing", "track": "RN to BSN", "college": "Nursing",
        "department": "Andy & Barbara Gessner College of Nursing", "credits": 30, "year": "2022-2023",
        "url": UH + "nursing/academics/undergraduate-programs/rn-to-bsn/degree-plan/uh-rn-to-bsn-2-2-transfer-plan-2022-2023.pdf",
        "entry": "For registered nurses who have an associate degree in nursing.",
        "note": "These are the 30 nursing credits you take at UH. UH does not print a semester order for them, so the order here only follows the prerequisites on the plan.",
        "semesters": [
            (11, ["3|NURS 3310|", "3|NURS 3311|", "3|NURS 3315|", "2|NURS 4212|"]),
            (6, ["3|NURS 4312|", "3|NURS 4314|"]),
            (3, ["3|NURS 4322|"]),
            (5, ["5|NURS 4521|"]),
            (5, ["5|NURS 4520|"]),
        ],
    },
]
