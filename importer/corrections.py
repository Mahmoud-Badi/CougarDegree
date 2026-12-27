"""Fixes typed in by hand after reading the PDF, for rows the reader merges or splits wrongly.
Key: (map number, semester number). Each row: credits | code column | title column."""
ROWS = {
 ('003',2): ['5|ARCH 1501|ARC/IntArc Studio II','3|ENGL 1302|Fresh. Comp. II','3|MATH 2312|Pre-calculus','3|HIST 1302|US Since 1877'],
 ('011',8): ['4|MUSA 44xx|Applied Lessons','1|MUSI 11xx|Large Ensemble','1|MUSA 4189|Senior Recital','1|MUSI 41xx|Chamber Music or Orchestral Repertoire (MUSI 4198)','3|GOVT 2305|U.S. Govt. & Politics','3|CORE|Life & Physical Science','3|MUSI 43xx|Advanced Music or Music Theory Elective'],
 ('132',3): ['3|CORE|Creative Arts','3|CHEM 2323|Organic Chemistry I','1|CHEM 2123|Organic Chemistry I Lab','3-4|MATH 2415 or MATH 3338 or MATH 3339|Calculus III or Probability or Statistics for the Sciences','3|BIOL 3301|Mendelian and Population Genetics'],
 ('133',5): ['3|CORE|American History','2|BIOL 4206 or BIOL 4272 or BIOL 3224 or BCHS 3201|Ecology and Evolution Lab or Cellular & Developmental Bio Lab or Human Physiology Lab or Biochemistry I Lab','3|BIOL 4374|Cell Biology','3|GOVT 2306|US & Texas Constitutions & Politics','3|PHYS 1301|College Physics I','1|PHYS 1101|College Physics I Lab'],
 ('028',3): ['3|THEA 2390|Technical Drawing','3|THEA 2342|Dramatic Structures','1|THEA 1111|Production','3|DRAM 1330 or DRAM 2331 or THEA 2373|Scenic, Lighting and Sound, or Costume Technology','3|THEA 2383|Stage Management II','3|CORE|Math Reasoning'],
 ('029',1): ['3|THEA 1332|Fundamentals of Theatre','3|DRAM 1351|Acting I','3|DRAM 1330 or DRAM 2331 or THEA 2373|Scenic Technology, or Lighting & Sound Technology, or Costume Technology','3|THEA 3302 or THEA 3303 or THEA 3304 or THEA 3305|Playwriting Workshop','3|ENGL 1301|First Year Writing I'],
 ('029',3): ['3|THEA 3302 or THEA 3303 or THEA 3304 or THEA 3305|Playwriting Workshop','3|THEA 2342|Dramatic Structures and Genres','1|THEA 1111|Production','3|DRAM 1330 or DRAM 2331 or THEA 2373|Scenic Technology, or Lighting & Sound Technology, or Costume Technology','3|CORE|Math Reasoning'],
}
ROWS[('134',5)] = ROWS[('133',5)]
# One row replaced by others: (map, semester, text the row starts with): new rows
SPLIT = {
 ('058',7,'BUSI 4350'): ['3|BUSI 4350|Business Law & Ethics','3|FINA 3332 or MARK 3336 or SCM 3301 or ENTR 3310 or ENTR 3312|Business Elective'],
 ('065',1,'ENGI 1100'): ['1|ENGI 1100|Introduction to Engineering','4|MATH 2413|Calculus I'],
 ('066',7,'*HRD 4301'): ['3|HRD 4301|Global Leadership in HRD','3|HRD 4344|Designing E-learning Apps'],
 ('067',7,'Retailing'): ['3|Elective|Retailing & Consumer Sciences Elective','3|Elective|Free Elective or Minor'],
 ('071',5,'*CIS 3343'): ['3|CIS 3343|Info Sys Analysis & Design','3|CIS 2368|Adv Information Sys Develop'],
 ('073',7,'*TLIM 4342'): ['3|TLIM 4342|Quality Improvement Methods','3|TLIM 4371|Leading Change in Workplace'],
 ('074',3,'MECE 2261'): ['2|MECE 2261|Mechanical Engineering Practicum','3|CORE|Language, Philosophy & Culture'],
 ('074',6,'CORE MECE'): ['3|CORE|American History','3|MECE 3381|Intro to Finite Element Methods'],
 ('074',6,'MECE 3360'): ['3|MECE 3360|Experimental Methods'],
 ('074',6,''): [],
 ('084',4,'CORE COMM'): ['3|CORE|Social & Behavioral Sciences','3|Elective|Approved COMM Major Elective'],
 ('137',7,'CHEM 4369'): ['3|CHEM 4369|Analytical Chemistry II'],
 ('137',7,'CHEM 4229'): ['2|CHEM 4229|Analytical Chemistry II Lab'],
 ('137',7,'CHEM 4365'): ['4|CHEM 4365 + CHEM 4115|Inorganic Chemistry II and Lab'],
 ('141',2,'MATH 2414'): ['4|MATH 2414|Calculus II'],
 ('141',2,'GEOL 1147'): ['4|GEOL 1347 + GEOL 1147 or GEOL 1302 + GEOL 1102|Intro to Meteorology & Lab or Intro to Global Climate Change & Lab'],
 ('142',1,'CHEM 1111'): ['1|CHEM 1111|Fundamentals of Chemistry I Lab'],
 ('142',1,'GEOL 1147'): ['4|GEOL 1347 + GEOL 1147 or GEOL 1302 + GEOL 1102|Intro to Meteorology & Lab or Intro to Global Climate Change & Lab'],
 ('151',7,'PHYS 4321'): ['3|PHYS 4321|Intermediate Electromagnetic Theory'],
 ('151',7,'PHYS 3112'): ['4|PHYS 3312 + PHYS 3112 or PHYS 4421|Modern Optics & Lab or Electronic Devices & Applications'],
 ('150',2,'2325'): ['3|PHYS 2325|University Physics I'], ('150',2,'2125'): ['1|PHYS 2125|University Physics I Lab'],
 ('133',7,'CORE'): ['3|CORE|Language, Philosophy & Culture (Foreign Language, 2000 level)'],
 ('042',1,'CORE Mathematics'): ['3|MATH 1332 or MATH 1314|Mathematics'], ('042',1,'HIST 1301'): ['3|HIST 1301|The United States to 1877'],
 ('030',7,'THEA 3373'): ['3|THEA 3373 or THEA 3374 or THEA 3375 or THEA 3384|Theatre technology course'],
 ('030',8,'THEA 3376'): ['3|THEA 3376 or THEA 3386 or THEA 4367 or THEA 4393|Theatre technology course'],
 ('002',7,'INDS 4500'): ['5|INDS 4500 or INDS 5500|Design Studio VII or Arch (Int. Dis. Studio)'],
 ('017',5,'4102'): ['1|MUSI 4102|Acting for Opera I'], ('017',5,'3363'): ['3|MUSI 3363|History of Music II'], ('017',5,'3215'): ['2|MUSI 3215|Intro to Large Forms'], ('017',7,'2306'): ['3|GOVT 2306|Texas Govt. & Politics'],
 ('051',3,'EDUC 2301'): ['3|EDUC 2301|Introduction to Special Populations'], ('052',3,'EDUC 2301'): ['3|EDUC 2301|Introduction to Special Populations'],
}
SPLIT.update({
 # UH printed the credits of these two rows the wrong way round
 ('131',6,'PHYS 1302'): ['3|PHYS 1302|College Physics II'], ('131',6,'PHYS 1102'): ['1|PHYS 1102|College Physics II Lab'],
 ('068',7,'INDE 4111'): ['1|INDE 4111|Industrial Engineering Seminar'], ('068',7,'INDE 4320'): ['3|INDE 4320|Computer-Integrated Mfg.'],
})
SPLIT.update({
 # UH printed the code of the other government course: the title is that of GOVT 2305, and 2306 is already in semester 1
 ('057',3,'GOVT 2306'): ['3|GOVT 2305|US Government'],
 # ANTH 2304 is only named as a condition here
 ('095',5,'CORE OR Elective'): ['3|CORE|Writing in the Disciplines'], ('096',5,'CORE OR Elective'): ['3|CORE|Writing in the Disciplines'],
})
# Titles of courses that only the maps name, where the row says more than the title
TITLES = {
 'ACCT 2304': 'Accounting & the World', 'ART 3328': 'Rendering & Sketching', 'BTEC 4320': 'Intro to QA/QC in BTEC',
 'GSL 2351': 'Global Cultural Studies: An Intro',
}
# Summer terms: map: [(after semester, rows)]
SUMMERS = {
 '006':[(2,['3|CORE|Life & Physical Sciences','3|CORE|American History'])],
 '018':[(4,['3|CORE|Social & Behavioral Science','3|GOVT 2305|U.S. Govt. & Politics'])],
 '020':[(2,['3|CORE|American History','3|CORE|Life & Physical Science']),(4,['3|GOVT 2305|U.S. Govt. & Politics','3|HDFS 3300|Educational Psychology']),(6,['3|CORE|Life & Physical Science','3|CORE|Language, Philosophy & Culture'])],
 '021':[(2,['3|CORE|American History','3|CORE|Life & Physical Science']),(4,['3|GOVT 2305|U.S. Govt. & Politics','3|HDFS 3300|Educational Psychology']),(6,['3|CORE|American History','3|GOVT 2306|Texas Govt. & Politics'])],
 '022':[(4,['3|CORE|Social & Behavioral Science','3|CORE|Life & Physical Science']),(6,['3|CORE|Language, Philosophy & Culture'])],
 '023':[(6,['3|CORE|Life & Physical Science','3|CORE|Social & Behavioral Science'])],
 '024':[(4,['3|CORE|Language, Philosophy & Culture','3|CORE|Life & Physical Science'])],
 '031':[(2,['3|CORE|Life & Physical Sciences','3|HIST 1301|The United States to 1877'])],
 '045':[(4,['3|EDUC 2301|Introduction to Special Populations','3|CUIN 4375|Classroom Management']),(6,['3|SPEC 4367|Collaborative Consultation'])],
 '053':[(6,['3|SPEC 4353|Technology in Special Populations','3|SPEC 4367|Consultation Strategies & Coaching'])],
 '143':[(6,['3|GEOL 3355|Field Geology I','3|GEOL 3360|Field Geology II'])],
 '144':[(6,['3|GEOL 4355|Geophysical Field Camp'])],
 '152':[(6,['2|NURS 4212 or NURS 4216 or NURS 4218 or NURS 4220 or NURS 4297|NURS Elective (May mini session)'])],
}
# Places where the rows printed by UH do not add up to the total printed by UH. The rows are kept.
UH_ARITHMETIC = {'013','022','049','031','131','133','149','153'}
# Degree names that are missing from the top of the page or need the track added
NAMES = {
 '153':('B.A.','Public Policy',''),'154':('B.S.','Public Policy',''),
 '155':('B.A.','Mathematics','teachHOUSTON'),'156':('B.S.','Mathematics','teachHOUSTON'),
 '006':('B.A.','Art','Art EC-12 Certification Track'),'008':('B.F.A.','Photography/Video',''),'024':('B.A.','Music',''),
 '018':('B.M.','Music','Music Marketing'),'019':('B.M.','Music','Nonprofit Leadership'),'020':('B.M.','Music Education','Choral (Voice, Organ, Piano)'),'021':('B.M.','Music Education','Instrumental (Brass, Percussion, Strings, Woodwinds)'),'022':('B.M.','Music','Composition'),
 '027':('B.F.A.','Theatre','Acting'),'037':('B.B.A.','Entrepreneurship',''),
 '047':('B.S.','Health','Health Promotion'),'048':('B.S.','Health','Public Health'),
 '045':('B.S.','Teaching & Learning','EC-6 Generalist, Special Education/ESL'),'046':('B.S.','Teaching & Learning','EC-6 Generalist, Special Education'),'044':('B.S.','Teaching & Learning','EC-6 Generalist'),'043':('B.S.','Teaching & Learning','EC-6 Bilingual Generalist'),
 '039':('B.S.','Teaching & Learning','English Language Arts & Reading, Grades 4-8'),'040':('B.S.','Teaching & Learning','Mathematics, Grades 4-8'),'041':('B.S.','Teaching & Learning','Science, Grades 4-8'),'042':('B.S.','Teaching & Learning','Social Studies, Grades 4-8'),
 '049':('B.S.','Human Development & Family Sciences','EC-6 Generalist'),'050':('B.S.','Human Development & Family Sciences','Nonprofit Leadership'),'051':('B.A.','Human Development & Family Sciences','With a declared minor'),'052':('B.S.','Human Development & Family Sciences','With a declared minor'),'053':('B.S.','Human Development & Family Sciences','Dual degree with Special Populations M.Ed.'),
 '076':('B.S.','Global Hospitality Leadership',''),'077':('B.S.','Global Hospitality Leadership','Extend'),'078':('B.S.','Integrated Studies','Two concentration areas'),'079':('B.S.','Integrated Studies','Three concentration areas'),
 '087':('B.A.','Media Production','General'),
 '099':('B.A.','Economics',''),'100':('B.S.','Economics',''),'101':('B.A.','English','Applied Linguistics'),'102':('B.A.','English','Creative Writing'),'103':('B.A.','English','Literature'),
 '104':('B.S.','Human Nutrition and Foods','ACEND Track'),'105':('B.S.','Human Nutrition and Foods',''),'106':('B.S.','Human Nutrition and Foods','Nutritional Sciences Track'),
 '107':('B.S.','Exercise Science','Health Professions'),'108':('B.S.','Exercise Science','Primary Option'),'109':('B.S.','Exercise and Fitness Studies',''),'110':('B.S.','Sport Administration',''),
 '117':('B.A.','Philosophy, Politics, and Economics',''),
 '122':('B.A.','Sociology',''),'123':('B.S.','Sociology',''),'127':('B.S.','Sociology','Health and Medicine'),'128':('B.A.','Sociology','Workplace Diversity'),'129':('B.S.','Sociology','Workplace Diversity'),
 '133':('B.A.','Biology',''),'135':('B.S.','Honors Biomedical Sciences',''),
 '130':('B.A.',"Women's, Gender & Sexuality Studies",''),
 '147':('B.S.','Mathematics','Data Science'),'148':('B.S.','Mathematics','Mathematical Finance'),
}
RESEARCH = '3|BIOL 4340 or CHEM 4340 or PHYS 4340|Research Methods'
SPLIT.update({('155',6,'BIOL/CHEM/'): [RESEARCH], ('156',6,'BIOL/C HEM/'): [RESEARCH]})
for number in ('155', '156'):
    SPLIT.update({
        (number,6,'MATH 43XX'): ['3||MATH course, 4000 level, for the senior sequence'],
        (number,7,'MATH 43XX 4000-level Math El'): ['3||MATH Elective, 4000 level'],
        (number,7,'MATH 43XX 4000-level MATH El'): ['3||MATH Elective, 4000 level'],
        (number,7,'MATH 43XX 4000-level Math for'): ['3||MATH course, 4000 level, for the senior sequence'],
    })
