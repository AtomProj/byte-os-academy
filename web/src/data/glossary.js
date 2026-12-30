import { GLOSSARY_PART_1 } from './glossaryPart1.js';
import { GLOSSARY_PART_2 } from './glossaryPart2.js';

export const GLOSSARY = [...GLOSSARY_PART_1, ...GLOSSARY_PART_2];
export const GLOSSARY_BY_ID = Object.fromEntries(GLOSSARY.map((item) => [item.id, item]));
export const GLOSSARY_CATEGORIES = Array.from(new Set(GLOSSARY.map((item) => item.category)));
