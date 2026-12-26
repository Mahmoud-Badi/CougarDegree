import { setUpMap } from './map.js';
import { setUpAsk } from './ask.js';
import { setUpPlanner } from './planner.js';

const planner = setUpPlanner();
setUpAsk();
setUpMap({ onUse: planner.useCourses });
