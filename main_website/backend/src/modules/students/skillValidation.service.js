const { prisma } = require('../../infrastructure/database');
const { TECHNICAL_SKILLS } = require('../skills/technicalSkills');
const {
  SKILL_ALIASES,
  NON_TECHNICAL_SKILLS,
  EXTRA_TECHNICAL_SKILLS,
  SOFT_SKILLS,
  classifySkill,
  normalizeSkillKey,
  compactSkillKey
} = require('../skills/skillClassification');
const env = require('../../config/env');

// Canonical skills catalog for autocomplete, typo detection, and zero-latency lookup.
const KNOWN_SKILLS_CATALOG = new Map([
  ...([...TECHNICAL_SKILLS].map((k) => [k, toDisplayTitle(k)])),
  ...([...EXTRA_TECHNICAL_SKILLS].map((k) => [k, toDisplayTitle(k)])),
  ...([...NON_TECHNICAL_SKILLS].map((k) => [k, toDisplayTitle(k)])),
  ...([...SOFT_SKILLS].map((k) => [k, toDisplayTitle(k)])),
  ['.net', '.Net'],
  ['aws', 'AWS'],
  ['sql', 'SQL'],
  ['html', 'HTML'],
  ['css', 'CSS'],
  ['api', 'API'],
  ['etl', 'ETL'],
  ['dax', 'DAX'],
  ['fastapi', 'FastAPI'],
  ['gemini api', 'Gemini API'],
  ['langchain', 'LangChain'],
  ['langgraph', 'LangGraph'],
  ['langsmith', 'LangSmith'],
  ['llm', 'LLM'],
  ['mcp', 'MCP'],
  ['openai api', 'OpenAI API'],
  ['pyspark', 'PySpark'],
  ['pytorch', 'PyTorch'],
  ['rag', 'RAG'],
  ['a2a', 'A2A'],
  ['servicenow', 'ServiceNow'],
  ['chart.js', 'Chart.js'],
  ['three.js', 'Three.js'],
  ['angularjs', 'AngularJS'],
  ['crew ai', 'Crew AI'],
  ['j2ee', 'J2EE'],
  ['ui/ux', 'UI/UX'],
  ['php', 'PHP'],
  ['ai', 'Generative AI'],
  ['accounting', 'Accounting'],
  ['autocad', 'AutoCAD'],
  ['canva', 'Canva'],
  ['c#', 'C#'],
  ['c++', 'C++'],
  ['collaboration', 'Collaboration'],
  ['communication', 'Communication'],
  ['communication skills', 'Communication Skills'],
  ['conflict resolution', 'Conflict Resolution'],
  ['creativity', 'Creativity'],
  ['critical thinking', 'Critical Thinking'],
  ['dart', 'Dart'],
  ['data analysis', 'Data Analysis'],
  ['decision-making', 'Decision-making'],
  ['delegating tasks', 'Delegating tasks'],
  ['digital marketing', 'Digital Marketing'],
  ['email marketing', 'Email Marketing'],
  ['emotional intelligence', 'Emotional Intelligence'],
  ['employee engagement', 'Employee Engagement'],
  ['entrepreneurship', 'Entrepreneurship'],
  ['express.js', 'Express.js'],
  ['flutter', 'Flutter'],
  ['graphic design', 'Graphic Design'],
  ['graphql', 'GraphQL'],
  ['hr', 'HR'],
  ['hubspot', 'HubSpot'],
  ['interpersonal communication', 'Interpersonal communication'],
  ['ios', 'iOS'],
  ['java', 'Java'],
  ['javascript', 'JavaScript'],
  ['kotlin', 'Kotlin'],
  ['leadership', 'Leadership'],
  ['microsoft office', 'Microsoft Office'],
  ['mongodb', 'MongoDB'],
  ['mysql', 'MySQL'],
  ['nestjs', 'NestJS'],
  ['next.js', 'Next.js'],
  ['node.js', 'Node.js'],
  ['openness', 'Openness'],
  ['people skills', 'People skills'],
  ['photoshop', 'Photoshop'],
  ['postgresql', 'PostgreSQL'],
  ['power bi', 'Power BI'],
  ['powerpoint', 'PowerPoint'],
  ['presentation skills', 'Presentation Skills'],
  ['problem solving', 'Problem Solving'],
  ['problem-solving', 'Problem-Solving'],
  ['product management', 'Product Management'],
  ['project management', 'Project Management'],
  ['public speaking', 'Public speaking'],
  ['python', 'Python'],
  ['react', 'React'],
  ['recruitment', 'Recruitment'],
  ['redis', 'Redis'],
  ['research', 'Research'],
  ['responsibility', 'Responsibility'],
  ['sales', 'Sales'],
  ['sales & marketing', 'Sales & Marketing'],
  ['seo', 'SEO'],
  ['seo/sem marketing', 'SEO/SEM marketing'],
  ['selenium', 'Selenium'],
  ['social media', 'Social Media'],
  ['spring boot', 'Spring Boot'],
  ['sqlite', 'SQLite'],
  ['tally', 'Tally'],
  ['team building', 'Team Building'],
  ['teamwork', 'Teamwork'],
  ['time management', 'Time management'],
  ['typescript', 'TypeScript'],
  ['verbal/nonverbal communication', 'Verbal/nonverbal communication'],
  ['written communication', 'Written communication']
]);

function toDisplayTitle(lower) {
  return String(lower || '')
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length <= 2 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(' ');
}

function editDistance(a, b) {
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

function isObviousJunkSkill(clean) {
  if (!clean) return true;
  if (!/\p{L}/u.test(clean)) return true;
  if (/https?:\/\/|www\.|@/i.test(clean)) return true;
  const singleAlpha = clean.length === 1 && !/^(c|r)$/i.test(clean);
  if (singleAlpha) return true;
  if (/^(.)\1{2,}$/i.test(clean.replace(/\s+/g, ''))) return true;
  if (/(.)\1{3,}/i.test(clean)) return true;
  if (/^(asdf|qwer|zxcv|test\d*|dummy|sample|none|null|n\/a|na|xyz|abc)$/i.test(clean)) return true;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 5) return true;
  return false;
}

function findCatalogSuggestions(raw, extraCatalog = []) {
  const qNorm = normalizeSkillKey(raw);
  const qCmp = compactSkillKey(raw);
  if (!qCmp) return [];

  const pool = new Map(KNOWN_SKILLS_CATALOG);
  for (const item of extraCatalog) {
    if (item) {
      const k = normalizeSkillKey(item);
      if (k && !pool.has(k)) pool.set(k, String(item).trim());
    }
  }

  const scored = [];
  for (const [normKey, display] of pool.entries()) {
    const cCmp = compactSkillKey(display);
    if (!cCmp) continue;
    let score = 0;
    if (cCmp === qCmp) score = 100;
    else if (normKey.startsWith(qNorm) || cCmp.startsWith(qCmp)) score = 78;
    else if (qCmp.length >= 3 && cCmp.includes(qCmp)) score = 62;
    else {
      const maxLen = Math.max(qCmp.length, cCmp.length);
      if (qCmp.length >= 3 && Math.abs(qCmp.length - cCmp.length) <= 2) {
        const dist = editDistance(qCmp, cCmp);
        const limit = maxLen <= 5 ? 1 : 2;
        if (dist <= limit) score = 88 - dist * 12;
      }
    }
    if (score > 0) scored.push({ score, display, normKey });
  }
  scored.sort((a, b) => b.score - a.score || a.display.localeCompare(b.display));
  const out = [];
  const seen = new Set();
  for (const item of scored) {
    const low = item.display.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      out.push(item.display);
      if (out.length >= 5) break;
    }
  }
  return out;
}

async function defaultAiValidateSkill(skillName) {
  const apiKey = (env.GROQ_API_KEY || process.env.GROQ_API_KEY || '').trim();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        temperature: 0,
        max_tokens: 140,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You validate job-portal skill names. Determine if the user input is a real professional, technical, tool, domain, or workplace soft skill vs a typo or nonsense. Reply strictly in JSON: {"valid": boolean, "normalized": string, "category": "technical"|"domain"|"soft", "suggestion": string|null, "reason": string}.'
          },
          {
            role: 'user',
            content: `Skill input: ${JSON.stringify(skillName)}\nIf it is a typo of a real skill (like "Jaha" for "Java" or "commucation" for "Communication Skills"), set valid=false and provide suggestion.`
          }
        ]
      })
    });
    if (!res.ok) return null;
    const body = await res.json();
    const content = body?.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content);
    if (typeof parsed?.valid !== 'boolean') return null;
    return parsed;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function defaultProctorSkillCheck(skillName, cfg = env) {
  if (!cfg.PROCTOR_API_BASE_URL) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      `${cfg.PROCTOR_API_BASE_URL}/api/skills/check?skill=${encodeURIComponent(skillName)}`,
      { method: 'GET', signal: controller.signal }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function categoryOfSkill(name, explicitCategory) {
  const validExplicit = explicitCategory && ['technical', 'domain', 'soft'].includes(explicitCategory)
    ? { skillType: explicitCategory }
    : null;
  return classifySkill(name, validExplicit);
}

/**
 * Validates and classifies a candidate skill name before adding it to Profile or launching a test.
 * Rejects typos ("Jaha" -> suggests "Java") and gibberish, and classifies soft vs technical/domain skills.
 */
async function validateCandidateSkillInput(rawInput, deps = {}) {
  const clean = String(rawInput || '').trim().replace(/\s+/g, ' ');
  if (isObviousJunkSkill(clean)) {
    return {
      valid: false,
      normalized: clean,
      category: null,
      suggestion: null,
      suggestions: [],
      reason: 'Enter a real skill name (for example Java, SQL, Excel, or Communication).'
    };
  }

  const lower = normalizeSkillKey(clean);
  const compact = compactSkillKey(clean);

  // 1. Direct alias or catalog match
  const aliased = SKILL_ALIASES.get(lower) || SKILL_ALIASES.get(compact);
  if (aliased) {
    return {
      valid: true,
      normalized: aliased,
      category: categoryOfSkill(aliased),
      suggestion: null,
      suggestions: []
    };
  }
  if (KNOWN_SKILLS_CATALOG.has(lower)) {
    const canonical = KNOWN_SKILLS_CATALOG.get(lower);
    return {
      valid: true,
      normalized: canonical,
      category: categoryOfSkill(canonical),
      suggestion: null,
      suggestions: []
    };
  }

  // 2. Check active question bank / skill definitions in DB
  let extraNames = [];
  try {
    const db = deps.db || prisma;
    if (db?.skillDefinition?.findMany) {
      const defs = await db.skillDefinition.findMany({ select: { canonicalName: true } });
      extraNames = (defs || []).map((d) => d.canonicalName).filter(Boolean);
      const exactDef = extraNames.find((n) => normalizeSkillKey(n) === lower);
      if (exactDef) {
        return {
          valid: true,
          normalized: exactDef,
          category: categoryOfSkill(exactDef),
          suggestion: null,
          suggestions: []
        };
      }
    }
  } catch {
    // Ignore optional DB catalog lookup failure
  }

  // 3. Check Proctor Assessment DB if available
  const proctorCheck = deps.proctorCheckFn
    ? await deps.proctorCheckFn(clean)
    : await defaultProctorSkillCheck(clean, deps.cfg || env);
  if (proctorCheck?.exists && proctorCheck.exactMatch?.skill) {
    const matched = String(proctorCheck.exactMatch.skill).trim();
    return {
      valid: true,
      normalized: matched,
      category: categoryOfSkill(matched),
      suggestion: null,
      suggestions: []
    };
  }

  // 4. Close typo / edit-distance check against catalog ("Jaha" -> "Java", "Pythn" -> "Python")
  const catalogSuggestions = findCatalogSuggestions(clean, extraNames);
  const topCatalog = catalogSuggestions[0] || null;
  if (topCatalog) {
    const topDist = editDistance(compact, compactSkillKey(topCatalog));
    const maxAllowedTypo = Math.max(compact.length, compactSkillKey(topCatalog).length) <= 5 ? 1 : 2;
    if (compact.length >= 3 && topDist > 0 && topDist <= maxAllowedTypo) {
      return {
        valid: false,
        normalized: clean,
        category: null,
        suggestion: topCatalog,
        suggestions: catalogSuggestions,
        reason: `“${clean}” is not a recognized skill. Did you mean “${topCatalog}”?`
      };
    }
  }

  // 5. Optional AI check for genuine unlisted professional skills vs nonsense
  const aiResult = deps.aiValidateFn
    ? await deps.aiValidateFn(clean)
    : process.env.NODE_ENV === 'test'
      ? null
      : await defaultAiValidateSkill(clean);

  if (aiResult) {
    if (!aiResult.valid) {
      const aiSuggestion = aiResult.suggestion ? String(aiResult.suggestion).trim() : topCatalog;
      const merged = [aiSuggestion, ...catalogSuggestions].filter(Boolean);
      const uniqueSuggestions = [...new Set(merged)].slice(0, 5);
      return {
        valid: false,
        normalized: clean,
        category: null,
        suggestion: uniqueSuggestions[0] || null,
        suggestions: uniqueSuggestions,
        reason: aiResult.reason || (uniqueSuggestions[0]
          ? `“${clean}” doesn't look right. Did you mean “${uniqueSuggestions[0]}”?`
          : `“${clean}” does not look like a recognized professional or workplace skill.`)
      };
    }
    const cleanNormalized = String(aiResult.normalized || clean).trim() || clean;
    const cat = categoryOfSkill(cleanNormalized, aiResult.category);
    return {
      valid: true,
      normalized: cleanNormalized,
      category: cat,
      suggestion: null,
      suggestions: []
    };
  }

  // 6. Deterministic fallback if AI unavailable: block suspicious short single-word unknown nonsense
  const noVowelLong = clean.length >= 5 && !/[aeiouy]/i.test(clean) && !/^[A-Z0-9.+#/-]+$/.test(clean);
  if (noVowelLong || (catalogSuggestions.length > 0 && compact.length <= 6 && !clean.includes(' '))) {
    const sug = catalogSuggestions[0] || null;
    return {
      valid: false,
      normalized: clean,
      category: null,
      suggestion: sug,
      suggestions: catalogSuggestions,
      reason: sug
        ? `“${clean}” is not in the skill list. Did you mean “${sug}”?`
        : `“${clean}” does not look like a recognized skill. Please pick from suggestions or check spelling.`
    };
  }

  return {
    valid: true,
    normalized: clean,
    category: categoryOfSkill(clean),
    suggestion: null,
    suggestions: []
  };
}

module.exports = {
  SKILL_ALIASES,
  KNOWN_SKILLS_CATALOG,
  editDistance,
  isObviousJunkSkill,
  findCatalogSuggestions,
  validateCandidateSkillInput
};
