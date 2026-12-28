"""UH's minors. minor_names.json holds all of them, from UH's 2026-2027 list. RULES holds the courses
of those whose department (or a saved catalog page) publishes them on an open page.

A rule is (credits, what it is, courses). In courses, a subject carries over to the numbers after it,
"COSC 3000+" is any COSC course from 3000 up and "-3500" leaves one out. No courses at all means
that the department approves them.
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
CATALOG = "https://publications.uh.edu/preview_program.php?catoid=63&poid={}"
UH = "https://www.uh.edu/"
CLASS = UH + "class/"
EDUCATION = UH + "education/degree-programs/"
HONORS = UH + "honors/programs-minors/honors-minors/"
GEOSCIENCE = UH + "nsm/earth-atmospheric/undergraduate/degree-programs/minors/index.php"
CATALOG_YEAR = "2026-2027"

HUMANITIES = "ARTH 4393, COMM 3372, CLAS 3374, ENGL 3318 3362 4341, HIST 3351 3394 3395 4365 4395, PHIL 3356, SPAN 3350, WGSS 3360 4350"
SOCIAL = "ANTH 3347, HLT 4302 4306, POLS 3390 3368, PSYC 3331, SOC 3321 3371 3372 3390"
GEOLOGY = "GEOL 3130 3145 3330 3331 3338 3340 3345 3370 3372 3373 3377 3383 4330 4331 4365 4397"

# name: hours, advanced hours, GPA, year of the source, source, rules, note
RULES = {
    "Aerospace Engineering": (18, 0, 2.0, "", "https://www.mae.uh.edu/undergraduate/degree-programs/minor-aerospace-engineering", [
        (3, "Dynamics", "MECE 3336 3400"), (3, "Materials", "MECE 3345, CIVE 3332, CHEE 3300"),
        (3, "Fluid mechanics", "MECE 3363, CHEE 3363, CIVE 3434, PETR 3363"), (3, "", "MECE 3338"),
        (6, "Electives", "GEOL 3378, PHYS 3305, MECE 5367 5388 5397 3381")], ""),
    "African American Studies": (18, 12, 2.0, "", CLASS + "aas/students/undergrad/minor/", [
        (3, "", "AAS 2320"), (3, "", "AAS 4370"), (6, "Africana Studies focus", "AAS 1000+"), (6, "Another focus", "AAS 1000+")],
        "The department keeps the list of courses for each focus, so check yours with them."),
    "Applied Behavior Analysis": (18, 9, 2.0, "", EDUCATION + "applied-behavior-analysis/applied-behavior-analysis-minor/", [
        (3, "", "SPEC 3370"), (3, "", "SPEC 3371"), (3, "", "SPEC 3372"), (3, "", "SPEC 3373"), (3, "", "SPEC 4374"), (3, "", "SPEC 4375")], "All six are offered online."),
    "Architecture": (15, 9, 2.0, "", UH + "architecture/programs/undergraduate-programs/minors/", [
        (3, "", "ARCH 2350"), (3, "", "ARCH 2351"), (9, "Advanced architecture", "ARCH 3000+ -3500 -3501 -4500 -4510 -5500")], "Design studios are not open to minors."),
    "Asian American Studies": (15, 9, 2.0, "2021", EDUCATION + "pdf-files-minors/aas_minor_degree-plan-8-2-2021.pdf", [
        (3, "", "AAMS 2300"), (3, "", "AAMS 4300"),
        (9, "Electives", "AMER 3300, ANTH 2302 2304 3363 4343, ARCH 3358, CHNS 2301 2302 3350 3352, COMM 3375 3379, AAMS 3310 3315 3390 3397 4320, ECON 3355, ENGL 2323 2325, HIST 3395, HLT 3330 3380, JPNS 2501 2502, POLS 3323 4320 4321 4322, RELS 3380, SOC 2325 3327 3397, WCL 3397")], ""),
    "Atmospheric Science": (15, 9, 2.0, "", GEOSCIENCE, [
        (3, "", "GEOL 1302"), (3, "", "GEOL 1347"), (3, "", "GEOL 3378"), (6, "Approved advanced electives", "")], ""),
    "Beverage Management and Marketing": (15, 9, 2.0, "", UH + "hilton-college/degrees-and-programs/undergraduate/bs-global-hospitality-leadership/beverage-minor-degree/", [
        (3, "", "GHL 3345"), (3, "", "GHL 3336"), (3, "", "GHL 4336"), (6, "Electives", "GHL 3335 3346 3445 4346")],
        "You need a 2.75 UH GPA to declare it, and at least 300 hours of work in the wine and spirits industry."),
    "Computer Science": (20, 9, 2.0, CATALOG_YEAR, "", [
        (3, "", "COSC 1336"), (4, "", "COSC 1437"), (4, "", "COSC 2436"), (9, "Approved advanced COSC", "COSC 3000+")],
        "To apply you need a 2.00 GPA on your last 60 hours, in your MATH courses and in your COSC courses."),
    "Creative Work": (15, 9, 3.0, "", HONORS + "center-creative-work/minor-requirements/index.php", [
        (3, "", "HON 3310"), (3, "", "HON 4315"),
        (9, "Electives", "AAS 3301, CHIN 3350, CLAS 3380 3381, ENGL 3367, GERM 3364 3381, HIST 3307 3324 3327 4390, HON 3311 3312 3313 3314 3397 4330, ITAL 3306 3309 4308, MAS 3341, MUSI 3303, PHIL 3361, WCL 2351 3373 4367")],
        "No more than two courses can also count for a major or another minor."),
    "Criminology, Law, and Deviance": (18, 9, 2.0, "", CLASS + "sociology/undergraduate-program/minors/criminology-minor/index.php", [
        (3, "", "SOC 3313"), (12, "Criminology courses", "SOC 3311 3312 3314 3335 3336 3337 3338 3382"), (3, "One more advanced SOC", "SOC 3000+")], ""),
    "Data and Society": (15, 9, 3.0, "", HONORS + "data-and-society/", [
        (3, "", "HON 3350"), (3, "", "HON 4350"), (9, "Electives", "CIS 4320, COMM 4372, ECON 3368, HON 3397 4355 4397, POLS 3312 3316")],
        "Open to every major. No more than two courses can also count for a major or another minor."),
    "Data Science": (15, 9, 2.0, CATALOG_YEAR, "", [
        (3, "", "COSC 1336"), (3, "", "COSC 2306"), (3, "", "COSC 3337"), (3, "", "COSC 4337"), (3, "One approved advanced course", "")],
        "Not open to Computer Science majors."),
    "Economics": (18, 12, 2.0, "", CLASS + "economics/undergraduate/minor/", [
        (3, "", "ECON 2302"), (3, "", "ECON 2301"), (3, "", "ECON 3332"), (3, "", "ECON 3334"), (6, "Advanced ECON", "ECON 3000+")], ""),
    "Education, Certification Track": (24, 9, 2.0, "2021", EDUCATION + "education-minor/7-12-minor-cert-2021.pdf", [
        (3, "", "EDUC 1301"), (3, "", "CUIN 3312"), (3, "", "EDUC 2301"), (3, "", "EDUC 4314"), (3, "", "CUIN 3347"), (3, "", "EDUC 4315"), (6, "Two teaching methods courses", "")],
        "For grades 7 to 12. You need a 2.50 UH GPA to declare it. English majors also take CUIN 4332."),
    "Education, Non-Certification Track": (15, 9, 2.0, "2021", EDUCATION + "education-minor/ed-minor-no-cert-12-2021.pdf", [
        (3, "", "EDUC 1301, CUIN 3316 3321"), (3, "", "HDFS 3300"),
        (9, "Electives", "ARED 3305, CUIN 3302 3347 4303 4315 4332 4361 4375, ELED 3320 3322, HLT 3303, EDUC 2301, SPEC 4364, MUED 2342")], ""),
    "English": (15, 12, 2.0, "", CLASS + "english/programs/undergraduate-studies/degree-program/", [
        (12, "Advanced English", "ENGL 3000+"), (3, "One more above the 1000 level", "ENGL 2000+")],
        "The department approves the courses."),
    "Energy and Sustainability": (18, 9, 2.0, "2025", HONORS + "energy-sustainability/courses/index.php", [
        (3, "", "ENRG 3310"), (3, "", "ENRG 4320"),
        (6, "Energy production and management", "ARAB 3377, ECON 4302, ENRG 3312 3377 4397, FINA 4370 4372 4373, INDE 3333, MIS 4390, POLS 4341 4349, SCM 4302, TECH 1325"),
        (6, "Sustainability and the future", "ARCH 3368 4373, BIOL 3368, CIVE 3331 4333 4337, ECON 3363, ENRG 3311 3312 4397, GEOL 1302 4365, HIST 3378, HON 3361, TECH 4310")],
        "You need a 2.5 GPA over at least 15 UH hours and sophomore standing to declare it."),
    "Energy Resources Engineering": (15, 9, 2.0, "", "https://www.petro.uh.edu/undergraduate/minor", [
        (12, "Four of five", "PETR 5342 5343 5344 5346 5348"), (3, "One more approved course", "")],
        "Only for engineering majors with junior standing and a 3.0 engineering GPA."),
    "Geology": (17, 9, 2.0, "", GEOSCIENCE, [
        (3, "", "GEOL 1303"), (1, "", "GEOL 1103"), (3, "", "GEOL 1304"), (1, "", "GEOL 1104"), (9, "Advanced geoscience", GEOLOGY)],
        "Not open to earth science majors. A grade below C- does not count."),
    "Geophysics": (19, 9, 2.0, "", GEOSCIENCE, [
        (3, "", "GEOL 1303"), (1, "", "GEOL 1103"), (3, "", "GEOL 4330"), (12, "Advanced geoscience", GEOLOGY)],
        "Six of the advanced hours have to be in geophysics. A grade below C- does not count."),
    "Health": (15, 9, 2.0, "", EDUCATION + "health-bs/docs/health-minor-degree-plan.pdf", [
        (3, "", "HLT 1353"), (3, "", "HLT 2320"), (3, "", "HLT 3301"), (6, "Advanced health", "HLT 3000+")], ""),
    "History": (15, 9, 2.0, "", CLASS + "history/undergraduate/minor-hist/", [
        (9, "Advanced history", "HIST 3000+"), (6, "Any history", "HIST 2000+")], "These come on top of the two U.S. history courses in the core."),
    "Human Development and Family Sciences": (15, 9, 2.0, "2022-2023", EDUCATION + "hdfs-minor/hdfs-minor-2022-2023.pdf", [
        (3, "", "HDFS 1300"), (3, "", "HDFS 2314"), (9, "Three of these", "HDFS 3300 3310 3317 3318 3320 3350 4315 4316 4317 4318 4320 4325 4397")], ""),
    "Human Nutrition": (15, 9, 2.0, "2026", CLASS + "hhp/_docs/nutrplans2026/nutr-minor-fa26.pdf", [
        (3, "", "NUTR 2332"), (12, "Advanced nutrition", "NUTR 3000+")], ""),
    "Kinesiology": (18, 9, 2.0, "", CLASS + "hhp/undergrad-programs/kinesiology-exercise-science/minor/", [
        (3, "", "KIN 1352"), (3, "", "KIN 3305"), (3, "", "KIN 3306"), (3, "", "KIN 3309"), (3, "", "KIN 4315"), (3, "", "PHYS 1301")],
        "KIN 3306 needs 6 hours of biology first, and PHYS 1301 needs MATH 2312."),
    "Latin American Studies": (15, 9, 2.0, "", CLASS + "last/minor/", [
        (15, "Approved courses", "ANTH 3324 3336, ARTH 3312 3314 4394, ENGL 3322 3361 4394, HISP 2374, HIST 2321 2348 2349 2371 2372 2374 3301 3302 3336 3369 3370 3376 3396 3320 4366 4369 3330 3331, POLS 3321 3322 3372, SOC 3373, SPAN 2311 2312 3301 3305 3306 3331 3350 3374 3375 3384 4337 4367 4368 4388 4397")],
        "Take them in at least two departments. Only 6 hours can also count for something else."),
    "Leadership Studies": (16, 13, 3.0, "", HONORS + "leadership-studies/minor-requirements/index.php", [
        (3, "", "HON 3330"), (1, "", "HON 4130"),
        (3, "Leadership as an individual", "ENGI 2304, HON 3312 3332 3397 4330, PHIL 3351 3358, SPCH 1318, TLIM 3363"),
        (3, "Leadership within groups", "HDFS 3300, HON 3331 3397 4397, MANA 3335, SOC 3342, TLIM 3340"),
        (3, "Leadership in a global context", "HIST 4361, HON 3361 3397, POLS 3318 3365, SOC 3365"), (3, "Field experience", "")],
        "At most 6 hours can also count for your major."),
    "Legal Studies": (18, 9, 2.5, "", CLASS + "political-science/_docs/undergraduate/legal-studies-minor.pdf", [
        (3, "Analytical reasoning", "PHIL 1321 2321 3350 3351 3355 3357 3358 3375, POLS 3310 3342 3343"),
        (3, "Communications", "COMM 2356 3360, LST 3351 4392, POLS 3348 3361 3381 3383 3393, SPAN 3307, SPCH 1315 1321"),
        (3, "Historical and theoretical perspectives", "AAS 3354, COMM 4303, HIST 4355, POLS 3340 3349 3350, LST 3351, POLS 3368 3376 3378 3390 4333 4344 4348, PSYC 3334, SOC 3300 3311 3327 3343, WGSS 3322 3350"),
        (9, "Legal issues and policies", "AAS 3348 3349, ECON 4321, LST 3354 3356 3357 3359 3385 3386, POLS 3318 3319 3344 3345 3346 3355 3358 4366 4397, PSYC 3334, SOC 3311 3313")],
        "At most 6 hours can also count for your major or another minor."),
    "Lesbian, Gay, Bisexual and Transgender (LGBT) Studies": (18, 9, 2.0, "2016", CLASS + "ws/students/major-minors/_docs/glbtstudiesminorgeneralinfofinal-2016.pdf", [
        (3, "", "WGSS 2360"), (9, "Approved LGBT studies courses", "ENGL 3367 4341, HIST 3351, COMM 3300 3372 4334, WCL 3373, WGSS 3360, ANTH 3306, HLT 4302, PSYC 3331 3337, SOC 3390 3373"),
        (3, "One advanced WGSS course", HUMANITIES + ", " + SOCIAL), (3, "Capstone", "")], "At most 6 hours can also count for your major. The list is from 2016, so ask for the current one."),
    "Mathematics": (18, 9, 2.0, CATALOG_YEAR, "", [
        (3, "One 4000 level course", "MATH 4000+"), (6, "Advanced math", "MATH 3000+"), (9, "More math", "MATH 2000+ -2311 -2312")],
        "Special problems and selected topics do not count as advanced hours. Courses that cannot be used for a science degree may not count either, so this starts at calculus."),
    "Medicine and Society": (15, 9, 2.0, "", HONORS + "medicine-society-program/course-offerings-and-requirements/index.php", [
        (3, "", "HON 3301"), (12, "Electives", "ANTH 3351 3364 4331, BIOL 3350, COMM 3300 3301 3304, ENGL 4371, HIST 3303 3316 3319 4361, HON 3300 3302 3303 3304 3305 3306 3307 3308 3309 3341 3342 3343 3344 3345 3397 4330 4397, IDNS 4391 4392, PHIL 3354, POLS 3352 3353, SOC 3380, SPAN 3343 4343")],
        "At most 6 hours can also count for your major."),
    "Mexican American and Latino/a Studies": (15, 9, 2.0, "", CLASS + "cmals/programs-opportunities/minor/", [
        (3, "", "MAS 2340"), (12, "Approved liberal arts and social science courses", "MAS 3000+")],
        "Other departments' courses count too. The center has the list. At most 3 hours can be Spanish language courses."),
    "National Security Studies": (18, 9, 2.5, "2021", CLASS + "political-science/_docs/undergraduate/nss-minor-sp-2021.pdf", [
        (3, "Capstone", "NSS 4345, AFSC 4301"),
        (3, "The contemporary security environment", "BUSI 1301, INTB 3354 3355, ECON 3342 4370, PHIL 3395, NSS 2342, GEOL 1302, POLS 3335 3382 4343 4348 4349 4394, HIST 3349 3362 3378 3383 3384 3394 3395 3397 4318 4361, SOC 3328, WCL 3346 4352 4379"),
        (3, "Security policies and institutions", "PHIL 3395, ECON 3342 4370, POLS 3313 3331 3344 3345 3346 3396 4334, HIST 3322 3375 3394 4318, IGS 2350"),
        (3, "One more from either list", "BUSI 1301, INTB 3354 3355, ECON 3342 4370, PHIL 3395, NSS 2342, POLS 3335 3382 4343 4348 4349 3313 3331 3344 3345 3346, HIST 3349 3362 3378 3383 3384 3322 3375"),
        (6, "Electives from the minor's list", "")], "At most 6 hours can also count for your major or another minor."),
    "Petroleum Engineering": (17, 9, 2.0, "", "https://www.petro.uh.edu/undergraduate/minor", [
        (1, "", "PETR 1111"), (3, "", "PETR 2311"), (1, "", "PETR 2111"), (3, "", "PETR 2313"), (9, "Three of these", "PETR 3362 3318 3315 3372")],
        "Only for engineering majors with junior standing and a 3.0 engineering GPA. A grade below C- does not count."),
    "Phronesis: Politics and Ethics": (19, 9, 2.0, "", HONORS + "phronesis/curriculum/", [
        (1, "", "HON 2101"), (3, "The Human Situation: Modernity", "ENGL 2361, HON 2341"), (3, "", "PHIL 3358"), (3, "", "POLS 3310"),
        (3, "Antiquity", "CLAS 3341 3350, ENGL 4360, HON 3374 3375 3397, PHIL 3382 3383, POLS 3340 4346"),
        (3, "Modernity", "ENGL 3352 4330, HIST 4338, HON 3371 3376 3378, PHIL 3304 3305 3386, POLS 3341 3349 3361"),
        (3, "Contemporary", "ENGL 4373, HIST 4361, HON 3373 3377 3390 3397 4390 4391, PHIL 3355 3388, POLS 3331 3376")], "Every course has to be an Honors section or approved for Honors credit."),
    "Political Science": (18, 9, 2.0, "2017", CLASS + "political-science/_docs/undergraduate/polsminorf17.pdf", [
        (3, "Political theory", "POLS 3310 3348 3349"), (3, "Methodology", "POLS 3312 3316"),
        (3, "International affairs", "POLS 3309 3311 3313 3315 3333 3336"), (3, "Advanced political science", "POLS 3000+"), (6, "Any political science", "POLS 2000+")],
        "The two government courses in the core do not count."),
    "Population Health": (15, 9, 2.0, "2023", CLASS + "sociology/_docs/2023/academic-advising-checklist---ph-minor.pdf", [
        (3, "", "POPH 2300"), (3, "", "SOC 3352 3353"),
        (9, "Electives", "SOC 3357 3380 3327 3328 3344 3351 3390 3392, COMM 3300 3301 3303 3340 3304, ECON 3368 4345 4374, HIST 3303 3316, PHIL 3354, POLS 3319 3375, POPH 3331, COSC 2306 3337 4337, MATH 4322")],
        "POPH 2300 needs a C. At most 6 hours can also count for a major in the same college."),
    "Physics": (17, 9, 2.0, "", UH + "nsm/physics/undergraduate/degree-reqs/", [
        (3, "", "PHYS 2325"), (1, "", "PHYS 2125"), (3, "", "PHYS 2326"), (1, "", "PHYS 2126"), (3, "", "PHYS 3315"), (6, "Advanced physics", "PHYS 3000+ -3396 -3398 -3399 -4396 -4398 -4399")],
        "Independent study, senior research and an honors thesis do not count as advanced hours."),
    "Psychology": (18, 9, 2.0, "", CLASS + "psychology/undergraduate/minor/", [
        (3, "", "PSYC 2301"), (3, "", "PSYC 2305"), (9, "Advanced psychology", "PSYC 3000+"), (3, "Any psychology", "PSYC 1000+")],
        "Every course needs a C or higher. Most advanced courses also ask for PSYC 2317 first."),
    "Public Leadership": (15, 9, 2.0, "2022", UH + "hobby/undergraduate/documents/public_leadership_minor.pdf", [
        (15, "Approved POLC courses", "POLC 1311 2312 3313 3314 3315 3322 3341 4342 4344 4349 4390 4398")], ""),
    "Quantitative Social Science": (18, 9, 2.0, "2021", CLASS + "political-science/_docs/undergraduate/qss-minor-checklist---fall-2021-update.pdf", [
        (3, "Statistics", "ECON 2370, PSYC 3301, MATH 1342 2311, SOC 3400, POLS 3316"), (3, "Research design", "COMM 2300, PSYC 2305, MAS 3344, SOC 3401, POLS 3312"),
        (3, "Regression analysis", "ECON 3370, QSS 3301"), (3, "Directed research", "ECON 3399, SOC 3398, POLS 3399, QSS 4398, PSYC 3399"),
        (6, "Advanced electives", "ECON 4335 4349 4360 4374 4338 4395, POLS 3381, PSYC 4347, SOC 3351 3352 3380")],
        "At most 6 hours can also count for your major or another minor."),
    "Religious Studies": (15, 9, 2.0, "", CLASS + "ccs/rels/minor-reqs/", [
        (3, "", "RELS 1301"), (3, "One 2000 level course", "RELS 2310 2311 2330 2335 2336 2340 2345 2350 2360 2372 2380 2396, ANTH 2365"),
        (9, "Advanced courses", "RELS 3000+, ANTH 3335 3338 3348, CCS 3393, ENGL 4360, HIST 3391 4332, ILAS 3300, WCL 3341")], ""),
    "Sociology": (18, 9, 2.0, "", CLASS + "sociology/undergraduate-program/minors/sociology-minor/index.php", [
        (3, "", "SOCI 1301"), (12, "Advanced sociology", "SOC 3000+"), (3, "Any sociology", "SOC 1000+, SOCI 1000+")], ""),
    "Spanish for the Global Professions": (15, 15, 2.0, "", CLASS + "spanish/undergraduate/index.php", [
        (3, "", "SPAN 3301 3307"), (3, "", "SPAN 3302 3308"), (3, "", "SPAN 3339"),
        (6, "One track: business, health or translation", "SPAN 3341 3342 3343 4343 3312 4313 4387")],
        "The second course in each pair is for heritage speakers. Business is SPAN 3341 and 3342, health is 3343 and 4343, translation is 3312 with 4313 or 4387."),
    "Spanish": (15, 9, 2.0, "", CLASS + "spanish/undergraduate/index.php", [
        (3, "", "SPAN 2312 2308"), (3, "", "SPAN 3301 3307"), (3, "", "SPAN 3302 3308"), (6, "Advanced Spanish", "SPAN 3000+")],
        "The second course in each pair is for heritage speakers."),
    "Women’s Studies": (18, 9, 2.0, "2016", CLASS + "ws/students/major-minors/_docs/wost_minor_2016.pdf", [
        (3, "", "WGSS 2350"), (6, "Humanities", HUMANITIES), (6, "Social science", SOCIAL), (3, "One more from either list", HUMANITIES + ", " + SOCIAL)],
        "At most 6 hours can also count for your major. The list is from 2016, so ask for the current one."),
}

# Who can take it, and how many hours may also count for the major, where the source says so
LIMITS = {
    "Aerospace Engineering": {"college": "Engineering"}, "Creative Work": {"share": 6}, "Data and Society": {"share": 6},
    "Data Science": {"closed": ["Computer Science"]}, "Energy Resources Engineering": {"college": "Engineering"},
    "Geology": {"closed": ["Earth Science", "Geology", "Geophysics"]}, "Geophysics": {"closed": ["Earth Science", "Geology", "Geophysics"]},
    "Latin American Studies": {"share": 6}, "Leadership Studies": {"share": 6}, "Legal Studies": {"share": 6},
    "Lesbian, Gay, Bisexual and Transgender (LGBT) Studies": {"share": 6}, "Medicine and Society": {"share": 6},
    "National Security Studies": {"share": 6}, "Petroleum Engineering": {"college": "Engineering", "closed": ["Petroleum Engineering"]},
    "Physics": {"closed": ["Physics"]}, "Population Health": {"share": 6}, "Quantitative Social Science": {"share": 6}, "Women’s Studies": {"share": 6},
}

MANAGEMENT = "https://www.bauer.uh.edu/undergraduate/management/tracks.php"
# Tracks inside a major, shown only to that major
TRACKS = {
    ("Management", "Applied Leadership"): (18, [(3, "", "MANA 4346"), (3, "", "MANA 4347"),
        (12, "Track electives", "MANA 4310 4314 4333 4338 4340 4341 4344 4348 4350 4354 4356 4357 4359 4372 4380 4385 4386 4396 4397")]),
    ("Management", "Human Resource Management"): (21, [(3, "", "MANA 4330"), (3, "", "MANA 4336"), (3, "", "MANA 4358"), (3, "", "MANA 4355"), (3, "", "MANA 4353"),
        (6, "Track electives", "MANA 4310 4331 4334 4337 4338 4340 4341 4354 4356 4357 4359 4380 4385 4396 4397")]),
    ("Management", "Healthcare Leadership"): (9, [(3, "", "MANA 4312"), (6, "Track electives", "MANA 4372 4382 4396")]),
}


def expand(text):
    """ "COSC 1336 3000+ -3500" as ["COSC 1336", "COSC 3000+", "-COSC 3500"] """
    result, subject = [], None
    for word in text.replace(",", " ").split():
        if re.fullmatch(r"[A-Z]{3,4}", word):
            subject = word
        else:
            assert re.fullmatch(r"-?\d{4}\+?", word), word
            result.append(f"-{subject} {word[1:]}" if word[0] == "-" else f"{subject} {word}")
    return list(dict.fromkeys(result))


def build_rules(name, hours, rules, problems):
    if sum(r[0] for r in rules) != hours:
        problems.append(f"{name} minor: rules add to {sum(r[0] for r in rules)}, UH says {hours}")
    return [{"credits": credits, "title": title, "from": expand(text)} for credits, title, text in rules]


def build_minors(problems):
    names = json.loads((HERE / "minor_names.json").read_text())
    unknown = set(RULES) - {n for n, _ in names}
    assert not unknown, unknown
    slug = lambda text: re.sub(r"[^a-z0-9]+", "-", text.lower().replace("’", "")).strip("-")
    minors = []
    for name, number in names:
        minor = {"id": slug(name), "name": name, "url": CATALOG.format(number)}
        if name in RULES:
            hours, advanced, gpa, year, url, rules, note = RULES[name]
            minor |= {"url": url or minor["url"], "hours": hours, "advanced": advanced, "gpa": gpa, "year": year, "note": note,
                      "rules": build_rules(name, hours, rules, problems)} | LIMITS.get(name, {})
        minors.append(minor)
    for (major, name), (hours, rules) in TRACKS.items():
        minors.append({"id": slug(f"{major} {name}"), "name": name, "url": MANAGEMENT, "major": major, "hours": hours, "advanced": hours, "gpa": 2.0, "year": "", "note": "",
                       "rules": build_rules(name, hours, rules, problems)})
    return minors
