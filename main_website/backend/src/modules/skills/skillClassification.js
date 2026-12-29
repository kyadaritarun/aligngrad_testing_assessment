const { TECHNICAL_SKILLS } = require('./technicalSkills');

// Canonical behavioral / interpersonal soft skills: self-rated 1-10, no MCQ exam.
const SOFT_SKILLS = new Set([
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

// Non-technical domain / functional / business / design skills: self-rated 1-10, no technical MCQ exam.
const NON_TECHNICAL_SKILLS = new Set([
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

// Additional core software/engineering skills not in the 133 TECHNICAL_SKILLS set.
const EXTRA_TECHNICAL_SKILLS = new Set([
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

// Common aliases users type when adding or searching skills.
const SKILL_ALIASES = new Map([
  ['js', 'JavaScript'],
  ['javascript', 'JavaScript'],
  ['ts', 'TypeScript'],
  ['typescript', 'TypeScript'],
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
  ['express js', 'Express JS'],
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
  ['tailwind', 'Tailwind CSS'],
  ['tailwindcss', 'Tailwind CSS'],
  ['git', 'Git and Github'],
  ['github', 'Git and Github'],
  ['dotnet', '.Net'],
  ['gcp', 'Google Cloud Platform'],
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

const SOFT_SKILL_COMPACT = new Set([...SOFT_SKILLS].map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')));
const NON_TECHNICAL_COMPACT = new Set([...NON_TECHNICAL_SKILLS].map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')));

const SOFT_KEYWORD_RE = /\b(communication|communicating|leadership|teamwork|team building|problem solving|problem-solving|time management|interpersonal|negotiation|critical thinking|presentation skills?|public speaking|adaptability|empathy|active listening|work ethic|emotional intelligence|conflict resolution|decision-making|decision making|soft skills?)\b/i;

const NON_TECHNICAL_KEYWORD_RE = /\b(sales|marketing|recruit\w*|hiring|talent acquisition|human resources?|hr|accounting|bookkeeping|auditing|payroll|taxation|finance|financial|business development|operations management|logistics|supply chain|procurement|customer support|customer service|client relations?|branding|advertising|copywriting|content writing|journalism|public relations|graphic design|video editing|merchandising|retail|real estate|teaching|coaching|hospitality|seo|sem|crm|cold calling|lead generation|social media|product management|project management|event management|people management)\b/i;

const TECHNICAL_KEYWORD_RE = /\b(programming|coding|software|developer|backend|frontend|fullstack|full-stack|devops|sre|cloud|aws|azure|gcp|database|sql|nosql|postgres\w*|mysql|mongodb|redis|sqlite|oracle|duckdb|snowflake|bigquery|api|rest|graphql|grpc|microservices|docker|kubernetes|k8s|terraform|ansible|linux|unix|bash|powershell|networking|cybersecurity|cyber security|cryptography|machine learning|deep learning|llm|nlp|rag|generative ai|data science|data engineering|data analysis|etl|react|angular|vue|svelte|next\.?js|node\.?js|nest\.?js|express|django|flask|fastapi|spring|laravel|flutter|kotlin|swift|dart|golang|rust|typescript|javascript|python|java|php|ruby|scala|elasticsearch|kafka|airflow|spark|tableau|power bi|selenium|playwright|cypress|jest|pytest|junit|automation testing|qa testing|embedded|firmware|iot|blockchain|solidity|pytorch|tensorflow|scikit-learn|pandas|numpy|opencv|html|css)\b/i;
const SPECIAL_TECH_RE = /(?:^|[\s,/])(c\+\+|c#|\.net)(?=$|[\s,/])/i;

function normalizeSkillKey(name) {
  return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function compactSkillKey(name) {
  return String(name || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveSkillAlias(name) {
  const key = normalizeSkillKey(name);
  if (!key) return '';
  const compact = compactSkillKey(key);
  return SKILL_ALIASES.get(key) || SKILL_ALIASES.get(compact) || String(name || '').trim();
}

/**
 * Deterministic 3-way classifier ("technical" | "domain" | "soft") matching AlignGrad job rules:
 * - Soft skills ("Communication", "Leadership") -> "soft" (Self-rated)
 * - Known technical / coding / cloud skills & active MCQs -> "technical" (Exam required)
 * - Business/domain skills ("Sales & Marketing", "Recruitment", "Accounting") -> "domain" (Self-rated)
 * - Unlisted custom terms honor technical keywords, persisted AI `skillType`, else default safely to "domain".
 */
function classifySkill(name, skillRecord = null, { skillsWithMCQs = null } = {}) {
  const norm = normalizeSkillKey(name);
  if (!norm) return 'domain';
  const resolved = normalizeSkillKey(resolveSkillAlias(name));
  const compact = compactSkillKey(name);
  const resolvedCompact = compactSkillKey(resolved);

  // 1. Soft / behavioral skills (always soft)
  if (
    SOFT_SKILLS.has(norm) ||
    SOFT_SKILLS.has(resolved) ||
    (compact && SOFT_SKILL_COMPACT.has(compact)) ||
    (resolvedCompact && SOFT_SKILL_COMPACT.has(resolvedCompact)) ||
    SOFT_KEYWORD_RE.test(norm)
  ) {
    return 'soft';
  }

  // 2. Canonical technical skills (job-gating TECHNICAL_SKILLS + core coding/cloud additions)
  if (
    TECHNICAL_SKILLS.has(norm) ||
    TECHNICAL_SKILLS.has(resolved) ||
    EXTRA_TECHNICAL_SKILLS.has(norm) ||
    EXTRA_TECHNICAL_SKILLS.has(resolved)
  ) {
    return 'technical';
  }

  // 3. Explicit non-technical domains (Sales & Marketing, Recruitment, Accounting, etc.)
  if (
    NON_TECHNICAL_SKILLS.has(norm) ||
    NON_TECHNICAL_SKILLS.has(resolved) ||
    (compact && NON_TECHNICAL_COMPACT.has(compact)) ||
    (resolvedCompact && NON_TECHNICAL_COMPACT.has(resolvedCompact)) ||
    NON_TECHNICAL_KEYWORD_RE.test(norm)
  ) {
    return 'domain';
  }

  // 4. Active MCQ quiz in Question Bank
  if (skillsWithMCQs && (skillsWithMCQs.has(norm) || skillsWithMCQs.has(resolved))) {
    return 'technical';
  }

  // 5. Technical keyword heuristic (handles unlisted frameworks/languages without AI)
  if (TECHNICAL_KEYWORD_RE.test(norm) || SPECIAL_TECH_RE.test(norm)) {
    return 'technical';
  }

  // 6. Persisted explicit classification (e.g. from AI validator on SkillsDialog add)
  if (skillRecord?.skillType === 'soft') return 'soft';
  if (skillRecord?.skillType === 'technical') return 'technical';
  if (skillRecord?.skillType === 'domain') return 'domain';

  // 7. Strict safe fallback: unknown non-keyword terms default to self-rated non-technical
  return 'domain';
}

function isSoftSkill(name, skillRecord = null, options = {}) {
  return classifySkill(name, skillRecord, options) === 'soft';
}

function isTechnicalSkill(name, skillRecord = null, options = {}) {
  return classifySkill(name, skillRecord, options) === 'technical';
}

function isNonTechnicalSkill(name, skillRecord = null, options = {}) {
  return classifySkill(name, skillRecord, options) !== 'technical';
}

module.exports = {
  SOFT_SKILLS,
  NON_TECHNICAL_SKILLS,
  EXTRA_TECHNICAL_SKILLS,
  SKILL_ALIASES,
  normalizeSkillKey,
  compactSkillKey,
  resolveSkillAlias,
  classifySkill,
  isSoftSkill,
  isTechnicalSkill,
  isNonTechnicalSkill
};
