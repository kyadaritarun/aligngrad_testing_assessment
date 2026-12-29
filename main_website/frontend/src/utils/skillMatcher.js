import { ALL_SKILLS } from '../constants';

// Behavioral / interpersonal soft skills: self-rated (1-10), no MCQ exam.
export const SOFT_SKILL_NAMES = new Set([
  'active listening',
  'adaptability',
  'analytical thinking',
  'attention to detail',
  'collaboration',
  'communication',
  'communication skills',
  'conflict resolution',
  'creativity',
  'critical thinking',
  'decision making',
  'decision-making',
  'delegating tasks',
  'emotional intelligence',
  'empathy',
  'employee engagement',
  'entrepreneurship',
  'flexibility',
  'interpersonal communication',
  'interpersonal skills',
  'leadership',
  'listening',
  'mentoring',
  'multitasking',
  'negotiation',
  'openness',
  'people skills',
  'presentation',
  'presentation skills',
  'problem solving',
  'problem-solving',
  'public speaking',
  'research',
  'responsibility',
  'self motivation',
  'self-motivation',
  'soft skills',
  'stress management',
  'team building',
  'teamwork',
  'time management',
  'verbal communication',
  'verbal/nonverbal communication',
  'work ethic',
  'written communication'
]);

// Canonical non-technical domain/business/design skills: self-rated (1-10), no technical exam.
export const NON_TECHNICAL_NAMES = new Set([
  'accounting',
  'advertising',
  'auditing',
  'b2b sales',
  'b2c sales',
  'bookkeeping',
  'brand management',
  'branding',
  'business analysis',
  'business development',
  'canva',
  'client relations',
  'cold calling',
  'content marketing',
  'content writing',
  'copywriting',
  'crm',
  'customer service',
  'customer success',
  'customer support',
  'digital marketing',
  'documentation writing',
  'email marketing',
  'event management',
  'finance',
  'financial analysis',
  'fundraising',
  'graphic design',
  'hr',
  'hubspot',
  'human resources',
  'inside sales',
  'journalism',
  'lead generation',
  'logistics',
  'marketing',
  'merchandising',
  'microsoft office',
  'operations',
  'operations management',
  'payroll',
  'people management',
  'photoshop',
  'powerpoint',
  'pr',
  'procurement',
  'product management',
  'project management',
  'public relations',
  'recruitment',
  'retail',
  'sales',
  'sales & marketing',
  'sales and marketing',
  'sales management',
  'seo/sem marketing',
  'seo',
  'sem',
  'social media',
  'social media marketing',
  'supply chain',
  'supply chain management',
  'talent acquisition',
  'tally',
  'teaching',
  'training',
  'video editing'
]);

// Additional engineering/programming skills recognized beyond ALL_SKILLS.
const EXTRA_TECHNICAL_NAMES = new Set([
  'android',
  'cloud computing',
  'css',
  'dart',
  'devops',
  'duckdb',
  'express.js',
  'flask',
  'flutter',
  'genai',
  'go',
  'golang',
  'graphql',
  'ios',
  'kotlin',
  'laravel',
  'nestjs',
  'next.js',
  'next js',
  'node.js',
  'polars',
  'powershell',
  'pytest',
  'redis',
  'selenium',
  'spring boot',
  'sqlite',
  'svelte',
  'tailwind css',
  'typescript',
  'web development'
]);

// Extra skills surfaced in autocomplete with explicit non-technical vs technical typing.
const EXTRA_CATALOG_SKILLS = [
  { skill: 'Android', type: 'technical' },
  { skill: 'Cloud Computing', type: 'technical' },
  { skill: 'Communication', type: 'non-technical' },
  { skill: 'Content Writing', type: 'non-technical' },
  { skill: 'CSS', type: 'technical' },
  { skill: 'Dart', type: 'technical' },
  { skill: 'Data Analysis', type: 'technical' },
  { skill: 'DevOps', type: 'technical' },
  { skill: 'Digital Marketing', type: 'non-technical' },
  { skill: 'Express.js', type: 'technical' },
  { skill: 'Finance', type: 'non-technical' },
  { skill: 'Flutter', type: 'technical' },
  { skill: 'GraphQL', type: 'technical' },
  { skill: 'HR', type: 'non-technical' },
  { skill: 'HubSpot', type: 'non-technical' },
  { skill: 'Human Resources', type: 'non-technical' },
  { skill: 'iOS', type: 'technical' },
  { skill: 'Kotlin', type: 'technical' },
  { skill: 'NestJS', type: 'technical' },
  { skill: 'PowerPoint', type: 'non-technical' },
  { skill: 'Problem Solving', type: 'non-technical' },
  { skill: 'Project Management', type: 'non-technical' },
  { skill: 'Recruitment', type: 'non-technical' },
  { skill: 'Redis', type: 'technical' },
  { skill: 'Sales', type: 'non-technical' },
  { skill: 'Sales & Marketing', type: 'non-technical' },
  { skill: 'Selenium', type: 'technical' },
  { skill: 'SEO', type: 'non-technical' },
  { skill: 'Spring Boot', type: 'technical' },
  { skill: 'SQLite', type: 'technical' },
  { skill: 'Tailwind CSS', type: 'technical' },
  { skill: 'Tally', type: 'non-technical' }
];

const SKILL_ALIASES = new Map([
  ['js', 'JavaScript'],
  ['ts', 'TypeScript'],
  ['py', 'Python'],
  ['python3', 'Python'],
  ['reactjs', 'React'],
  ['react js', 'React'],
  ['nodejs', 'Node.js'],
  ['node', 'Node.js'],
  ['node js', 'Node.js'],
  ['nextjs', 'Next.js'],
  ['next js', 'Next.js'],
  ['expressjs', 'Express.js'],
  ['vuejs', 'Vue.js'],
  ['vue', 'Vue.js'],
  ['angular', 'AngularJS'],
  ['postgres', 'PostgreSQL'],
  ['pg', 'PostgreSQL'],
  ['mongo', 'MongoDB'],
  ['k8s', 'Kubernetes'],
  ['dsa', 'Data Structures & Algorithms'],
  ['ml', 'Machine Learning'],
  ['dl', 'Deep Learning (DL)'],
  ['nlp', 'Natural Language Processing'],
  ['genai', 'Generative AI'],
  ['golang', 'Go'],
  ['comm', 'Communication Skills'],
  ['communication', 'Communication'],
  ['problem solving', 'Problem Solving'],
  ['problemsolving', 'Problem Solving'],
  ['powerbi', 'Power BI'],
  ['ui ux', 'UI/UX'],
  ['uiux', 'UI/UX'],
  ['sales and marketing', 'Sales & Marketing'],
  ['sales & marketing', 'Sales & Marketing'],
  ['human resources', 'Human Resources'],
  ['seo', 'SEO/SEM marketing']
]);

const normalizeKey = (value) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
const compactKey = (value) => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const SOFT_SKILL_COMPACT = new Set([...SOFT_SKILL_NAMES].map(compactKey));
const NON_TECHNICAL_COMPACT = new Set([...NON_TECHNICAL_NAMES].map(compactKey));

const SOFT_KEYWORD_RE = /\b(communication|communicating|leadership|teamwork|team building|problem solving|problem-solving|time management|interpersonal|negotiation|critical thinking|presentation skills?|public speaking|adaptability|empathy|active listening|work ethic|emotional intelligence|conflict resolution|decision-making|decision making|soft skills?)\b/i;

const NON_TECHNICAL_KEYWORD_RE = /\b(sales|marketing|recruit\w*|hiring|talent acquisition|human resources?|hr|accounting|bookkeeping|auditing|payroll|taxation|finance|financial|business development|operations management|logistics|supply chain|procurement|customer support|customer service|client relations?|branding|advertising|copywriting|content writing|journalism|public relations|graphic design|video editing|merchandising|retail|real estate|teaching|coaching|hospitality|seo|sem|crm|cold calling|lead generation|social media|product management|project management|event management|people management)\b/i;

const TECHNICAL_KEYWORD_RE = /\b(programming|coding|software|developer|backend|frontend|fullstack|full-stack|devops|sre|cloud|aws|azure|gcp|database|sql|nosql|postgres\w*|mysql|mongodb|redis|sqlite|oracle|duckdb|snowflake|bigquery|api|rest|graphql|grpc|microservices|docker|kubernetes|k8s|terraform|ansible|linux|unix|bash|powershell|networking|cybersecurity|cyber security|cryptography|machine learning|deep learning|llm|nlp|rag|generative ai|data science|data engineering|data analysis|etl|react|angular|vue|svelte|next\.?js|node\.?js|nest\.?js|express|django|flask|fastapi|spring|laravel|flutter|kotlin|swift|dart|golang|rust|typescript|javascript|python|java|php|ruby|scala|elasticsearch|kafka|airflow|spark|tableau|power bi|selenium|playwright|cypress|jest|pytest|junit|automation testing|qa testing|embedded|firmware|iot|blockchain|solidity|pytorch|tensorflow|scikit-learn|pandas|numpy|opencv|html|css)\b/i;
const SPECIAL_TECH_RE = /(?:^|[\s,/])(c\+\+|c#|\.net)(?=$|[\s,/])/i;

// Build canonical technical names set aligned with backend TECHNICAL_SKILLS + EXTRA_TECHNICAL_NAMES.
const TECHNICAL_CATALOG_NAMES = new Set([...EXTRA_TECHNICAL_NAMES]);
ALL_SKILLS.forEach((entry) => {
  const key = normalizeKey(entry?.skill);
  if (!key) return;
  if (entry.type === 'technical' && !SOFT_SKILL_NAMES.has(key) && !NON_TECHNICAL_NAMES.has(key)) {
    TECHNICAL_CATALOG_NAMES.add(key);
  } else if (entry.type !== 'technical' && !SOFT_SKILL_NAMES.has(key)) {
    NON_TECHNICAL_NAMES.add(key);
    NON_TECHNICAL_COMPACT.add(compactKey(key));
  }
});

const categoryOfCatalogEntry = (name, declaredType) => {
  const k = normalizeKey(name);
  if (SOFT_SKILL_NAMES.has(k) || SOFT_KEYWORD_RE.test(k)) return 'soft';
  if (TECHNICAL_CATALOG_NAMES.has(k)) return 'technical';
  if (NON_TECHNICAL_NAMES.has(k) || declaredType === 'non-technical' || NON_TECHNICAL_KEYWORD_RE.test(k)) {
    return 'domain';
  }
  return declaredType === 'technical' ? 'technical' : 'domain';
};

// Build deduplicated catalog preserving canonical entries from ALL_SKILLS + EXTRA_CATALOG_SKILLS.
const catalogMap = new Map();
[...ALL_SKILLS, ...EXTRA_CATALOG_SKILLS].forEach((entry) => {
  const name = String(entry?.skill || '').trim();
  const key = normalizeKey(name);
  if (key && !catalogMap.has(key)) {
    const category = categoryOfCatalogEntry(name, entry?.type);
    catalogMap.set(key, {
      skill: name,
      type: category === 'technical' ? 'technical' : 'non-technical',
      category
    });
  }
});

export const EXPANDED_SKILL_CATALOG = [...catalogMap.values()];
export const EXPANDED_SKILL_NAMES = EXPANDED_SKILL_CATALOG.map((item) => item.skill);

/**
 * Classifies a skill as 'technical' | 'domain' | 'soft' matching backend rules:
 * - Soft behavioral skills ("Communication", "Problem Solving") -> 'soft'
 * - Known technical / coding / cloud / bank quiz skills -> 'technical'
 * - Business & non-technical domain skills ("Sales & Marketing", "Recruitment") -> 'domain'
 * - Ambiguous unlisted skills honor saved `skillRecord.skillType` / techSkills hint, else 'domain'.
 */
export function classifySkill(name, skillRecord = null, techSkills = null) {
  const key = normalizeKey(name);
  if (!key) return 'domain';
  const resolved = normalizeKey(SKILL_ALIASES.get(key) || SKILL_ALIASES.get(compactKey(key)) || name);
  const compact = compactKey(name);
  const resolvedCompact = compactKey(resolved);

  if (
    SOFT_SKILL_NAMES.has(key) ||
    SOFT_SKILL_NAMES.has(resolved) ||
    (compact && SOFT_SKILL_COMPACT.has(compact)) ||
    (resolvedCompact && SOFT_SKILL_COMPACT.has(resolvedCompact)) ||
    SOFT_KEYWORD_RE.test(key)
  ) {
    return 'soft';
  }

  if (TECHNICAL_CATALOG_NAMES.has(key) || TECHNICAL_CATALOG_NAMES.has(resolved)) {
    return 'technical';
  }

  if (
    NON_TECHNICAL_NAMES.has(key) ||
    NON_TECHNICAL_NAMES.has(resolved) ||
    (compact && NON_TECHNICAL_COMPACT.has(compact)) ||
    (resolvedCompact && NON_TECHNICAL_COMPACT.has(resolvedCompact)) ||
    NON_TECHNICAL_KEYWORD_RE.test(key)
  ) {
    return 'domain';
  }

  if (Array.isArray(techSkills)) {
    const info = techSkills.find((item) => normalizeKey(item?.name) === key);
    if (info) {
      if (info.isSoft || info.skillType === 'soft') return 'soft';
      if (info.hasQuiz || info.skillType === 'technical') return 'technical';
      if (info.isNonTechnical || info.skillType === 'domain') return 'domain';
    }
  }

  if (TECHNICAL_KEYWORD_RE.test(key) || SPECIAL_TECH_RE.test(key)) {
    return 'technical';
  }

  if (skillRecord?.skillType === 'soft') return 'soft';
  if (skillRecord?.skillType === 'technical') return 'technical';
  if (skillRecord?.skillType === 'domain') return 'domain';

  return 'domain';
}

export function isSoftSkill(name, skillRecord = null, techSkills = null) {
  return classifySkill(name, skillRecord, techSkills) === 'soft';
}

export function isTechnicalSkill(name, skillRecord = null, techSkills = null) {
  return classifySkill(name, skillRecord, techSkills) === 'technical';
}

export function isNonTechnicalSkill(name, skillRecord = null, techSkills = null) {
  return classifySkill(name, skillRecord, techSkills) !== 'technical';
}

/** True when the skill matches catalog rules/keywords directly without needing server validation. */
export function isKnownSkillOrKeyword(raw) {
  const key = normalizeKey(raw);
  if (!key) return false;
  const compact = compactKey(key);
  const alias = SKILL_ALIASES.get(key) || SKILL_ALIASES.get(compact);
  const resolved = normalizeKey(alias || raw);
  if (catalogMap.has(key) || catalogMap.has(resolved)) return true;
  if (SOFT_KEYWORD_RE.test(key) || NON_TECHNICAL_KEYWORD_RE.test(key)) return true;
  if (TECHNICAL_KEYWORD_RE.test(key) || SPECIAL_TECH_RE.test(key)) return true;
  return false;
}

export function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => i);
  for (let j = 1; j <= n; j++) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= m; i++) {
      const temp = dp[i];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[m];
}

export function isObviousJunkSkill(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return true;
  if (!/\p{L}/u.test(clean)) return true;
  if (/https?:\/\/|www\.|@/i.test(clean)) return true;
  if (clean.length === 1 && !/^(c|r)$/i.test(clean)) return true;
  if (/^(.)\1{2,}$/i.test(clean.replace(/\s+/g, ''))) return true;
  if (/(.)\1{3,}/i.test(clean)) return true;
  if (/^(asdf|qwer|zxcv|test\d*|dummy|sample|none|null|n\/a|na|xyz|abc)$/i.test(clean)) return true;
  if (clean.split(/\s+/).filter(Boolean).length > 5) return true;
  return false;
}

/**
 * Analyzes user text in Add Skill / Test a New Skill: resolves exact/alias hits,
 * surfaces typo suggestions ("Jaha" -> "Java", "commucation" -> "Communication"),
 * and detects obvious junk strings before saving or launching exams.
 */
export function analyzeSkillSearch(rawQuery, takenNames = []) {
  const clean = String(rawQuery || '').trim().replace(/\s+/g, ' ');
  const qNorm = normalizeKey(clean);
  const qCmp = compactKey(clean);
  const taken = new Set((takenNames || []).map(normalizeKey));

  if (!clean) {
    return { clean: '', exactMatch: null, matches: [], didYouMean: null, typoMatches: [], isJunk: false };
  }

  const isJunk = isObviousJunkSkill(clean);
  const aliasTarget = SKILL_ALIASES.get(qNorm) || SKILL_ALIASES.get(qCmp);
  let exactMatch = catalogMap.get(qNorm) || (aliasTarget ? catalogMap.get(normalizeKey(aliasTarget)) : null) || null;
  if (!exactMatch && aliasTarget) {
    const category = classifySkill(aliasTarget);
    exactMatch = {
      skill: aliasTarget,
      type: category === 'technical' ? 'technical' : 'non-technical',
      category
    };
  }

  const substringMatches = [];
  const fuzzyMatches = [];

  for (const item of EXPANDED_SKILL_CATALOG) {
    const itemKey = normalizeKey(item.skill);
    if (taken.has(itemKey)) continue;
    const itemCmp = compactKey(item.skill);
    if (itemKey.includes(qNorm) || (qCmp.length >= 2 && itemCmp.includes(qCmp))) {
      const starts = itemKey.startsWith(qNorm) || itemCmp.startsWith(qCmp);
      substringMatches.push({ ...item, rank: starts ? 90 : 70 });
    } else if (qCmp.length >= 3 && Math.abs(qCmp.length - itemCmp.length) <= 2) {
      const dist = editDistance(qCmp, itemCmp);
      const limit = Math.max(qCmp.length, itemCmp.length) <= 5 ? 1 : 2;
      if (dist <= limit) {
        fuzzyMatches.push({ ...item, dist, rank: 85 - dist * 12 });
      }
    }
  }

  substringMatches.sort((a, b) => b.rank - a.rank || a.skill.localeCompare(b.skill));
  fuzzyMatches.sort((a, b) => a.dist - b.dist || b.rank - a.rank || a.skill.localeCompare(b.skill));

  const matches = [];
  const seen = new Set();
  const pushItem = (entry) => {
    const k = normalizeKey(entry.skill);
    if (!taken.has(k) && !seen.has(k)) {
      seen.add(k);
      matches.push({ skill: entry.skill, type: entry.type, category: entry.category });
    }
  };
  if (exactMatch) pushItem(exactMatch);
  substringMatches.forEach(pushItem);
  fuzzyMatches.forEach(pushItem);

  const didYouMean = !exactMatch && fuzzyMatches.length > 0 ? fuzzyMatches[0].skill : null;
  const typoMatches = !exactMatch ? fuzzyMatches.slice(0, 4).map((m) => ({ skill: m.skill, type: m.type, category: m.category })) : [];

  return {
    clean,
    exactMatch,
    matches: matches.slice(0, 8),
    didYouMean,
    typoMatches,
    isJunk
  };
}
