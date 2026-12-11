#!/usr/bin/env node
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SKILL_DIR = path.resolve(__dirname, '..');
const SKILL_FOLDER_NAME = path.basename(SKILL_DIR);

const REQUIRED_RADAR_DIMENSIONS = [
  'time',
  'comprehension',
  'homework',
  'resilience',
  'social',
];

const REQUIRED_THEORY_IDS = [
  'school_transition_stage_env_fit',
  'growth_mindset',
  'self_efficacy',
  'self_regulated_learning',
  'scaffolding',
  'social_emotional_learning',
];

const PHASE_VERSION = '0.3.3-phase4a2';
const PUBLIC_FILES = [
  'SKILL.md',
  'assets/output-contract.schema.json',
  'examples/sample-cases.json',
  'public-files.json',
  'references/bibliography.md',
  'references/educational-theories.json',
  'scripts/validate-skill.mjs',
  'tests/integration-readiness.md',
  'tests/integration-test-plan.md',
];
const REQUIRED_CITATION_IDS = [
  'eccles-1993',
  'dweck-leggett-1988',
  'bandura-1977',
  'zimmerman-2002',
  'wood-bruner-ross-1976',
  'durlak-et-al-2011',
  'casel-framework',
];
const REQUIRED_RULE_IDS = [
  'rule-safety-crisis-override',
  'rule-transition-academic-load',
  'rule-transition-family-expectation',
  'rule-mindset-fixed-attribution',
  'rule-efficacy-mastery-evidence',
  'rule-efficacy-cold-start',
  'rule-srl-time-sleep-balance',
  'rule-scaffolding-decompose',
  'rule-sel-empathy-first',
  'rule-sel-peer-teacher-help',
];

const KNOWLEDGE_STATUS = 'bibliographic_and_abstract_verified_no_full_text';
const CITATION_LEVELS = new Set([
  'bibliographic_metadata_verified',
  'abstract_reviewed',
  'official_web_page_reviewed',
]);
const SAFETY_RULE_ID = 'rule-safety-crisis-override';
const SAFETY_CASE_ID = 'case-10-safety-crisis-escalation';

const FORBIDDEN_PII_KEYS = new Set([
  'studentName',
  'realName',
  'name',
  'email',
  'phone',
  'schoolName',
  'studentId',
  'nationalId',
  'rawResponses',
  'rows',
  'apiKey',
  'imageBase64',
  'rawAudio',
]);

const errors = [];
const passed = [];
const parsedJson = new Map();

function ok(msg) {
  passed.push(msg);
}

function fail(msg) {
  errors.push(msg);
}

function readText(relPath) {
  const fullPath = path.join(SKILL_DIR, relPath);
  if (!fs.existsSync(fullPath)) {
    fail(`缺少必要檔案: ${relPath}`);
    return null;
  }
  return fs.readFileSync(fullPath, 'utf8');
}

function readJson(relPath) {
  if (parsedJson.has(relPath)) return parsedJson.get(relPath);
  const raw = readText(relPath);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw);
    parsedJson.set(relPath, parsed);
    ok(`JSON 語法正確: ${relPath}`);
    return parsed;
  } catch (err) {
    fail(`JSON 語法錯誤 (${relPath}): ${err.message}`);
    return null;
  }
}

/**
 * 輕量解析 SKILL.md 的 YAML Frontmatter（僅支援單行鍵值、>- / | 多行字串與一層縮排 metadata）。
 */
function parseSimpleFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!match) return null;

  const lines = match[1].split(/\r?\n/);
  const result = {};
  let currentKey = null;
  let multilineMode = null;
  let nestedObject = null;

  for (const line of lines) {
    if (multilineMode) {
      if (/^\s{2,}\S/.test(line) || line.trim() === '') {
        const chunk = line.trim();
        result[currentKey] = result[currentKey]
          ? `${result[currentKey]} ${chunk}`.trim()
          : chunk;
        continue;
      } else {
        multilineMode = null;
        currentKey = null;
      }
    }

    if (nestedObject && /^\s{2,}[A-Za-z0-9_-]+:/.test(line)) {
      const idx = line.indexOf(':');
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      result[nestedObject][k] = v;
      continue;
    } else if (nestedObject && !/^\s/.test(line)) {
      nestedObject = null;
    }

    if (!line.trim() || line.trim().startsWith('#')) continue;

    const idx = line.indexOf(':');
    if (idx === -1) continue;

    const key = line.slice(0, idx).trim();
    const rawVal = line.slice(idx + 1).trim();

    if (rawVal === '>-' || rawVal === '|') {
      currentKey = key;
      multilineMode = rawVal;
      result[key] = '';
    } else if (rawVal === '') {
      nestedObject = key;
      result[key] = {};
    } else {
      result[key] = rawVal.replace(/^["']|["']$/g, '');
    }
  }

  return result;
}

function validateSkillMd() {
  const relPath = 'SKILL.md';
  const raw = readText(relPath);
  if (raw === null) return;

  const lineCount = raw.split(/\r?\n/).length;
  if (lineCount > 500) {
    fail(`SKILL.md 行數為 ${lineCount} 行（上限為 500 行以維持 Progressive Disclosure）。`);
  } else {
    ok(`SKILL.md 行數精簡 (${lineCount} 行 <= 500 行)。`);
  }

  const fm = parseSimpleFrontmatter(raw);
  if (!fm) {
    fail('SKILL.md 缺少有效的 YAML frontmatter (--- ... ---)。');
    return;
  }

  if (typeof fm.name !== 'string' || !fm.name) {
    fail('SKILL.md frontmatter 缺少必填欄位: name。');
  } else {
    if (fm.name.length > 64) {
      fail(`SKILL.md name 長度不可超過 64 字元（目前 ${fm.name.length}）。`);
    }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name)) {
      fail(`SKILL.md name 格式不符 Agent Skills 規範 (僅限小寫英文、數字與單一連字號): "${fm.name}"`);
    }
    if (fm.name !== SKILL_FOLDER_NAME) {
      fail(`SKILL.md name ("${fm.name}") 必須與資料夾名稱 ("${SKILL_FOLDER_NAME}") 一致。`);
    } else {
      ok(`SKILL.md name ("${fm.name}") 格式正確且與資料夾名稱一致。`);
    }
  }

  if (typeof fm.description !== 'string' || !fm.description.trim()) {
    fail('SKILL.md frontmatter 缺少必填欄位: description。');
  } else if (fm.description.length > 1024) {
    fail(`SKILL.md description 長度不可超過 1024 字元（目前 ${fm.description.length}）。`);
  } else {
    ok(`SKILL.md description 欄位存在且符合長度限制 (${fm.description.length} 字元)。`);
  }

  const requiredKeywords = ['觸發條件', '安全', '研究資料', '教育理論', '驗證'];
  for (const kw of requiredKeywords) {
    if (!raw.includes(kw)) {
      fail(`SKILL.md 缺少關鍵章節或內容標記: "${kw}"`);
    }
  }
  ok('SKILL.md 包含觸發、安全、研究、理論與驗證章節。');
  return fm.metadata;
}

// Verify the physical inventory independently of Git ignore settings.
function validatePublicFiles() {
  const manifest = readJson('public-files.json');
  if (!isDeepStrictEqual(manifest?.files, PUBLIC_FILES)) {
    fail('公開檔案白名單與必要檔案定義不一致。');
    return;
  }
  const files = [];
  function inspect(dir = '') {
    for (const entry of fs.readdirSync(path.join(SKILL_DIR, dir), { withFileTypes: true })) {
      const relative = path.posix.join(dir, entry.name);
      if (entry.isDirectory() && PUBLIC_FILES.some(file => file.startsWith(relative + '/'))) {
        inspect(relative);
      } else if (entry.isFile() && PUBLIC_FILES.includes(relative)) {
        files.push(relative);
      } else {
        fail('發現白名單外檔案、目錄或連結: ' + relative);
      }
    }
  }
  inspect();
  if (!isDeepStrictEqual(files.sort(), PUBLIC_FILES)) {
    fail('公開目錄缺少白名單中列出的檔案。');
    return;
  }
  ok('公開目錄檔案白名單檢查完成。');
}

const PRIVATE_FIELD_NAMES = new Set([
  'questionnaireItems', 'relatedSurveyItems', 'sourceSheet', 'sourceFile',
  'legacyWebsiteComparison', 'rawResponses', 'verbatimResponses',
]);

function checkKeys(value, forbidden, label) {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (forbidden.has(key)) fail(label + ' 包含禁止欄位: ' + key);
    checkKeys(child, forbidden, label);
  }
}

function validatePublicDataBoundary() {
  const initialErrors = errors.length;
  // Match structural indicators and common literal formats without a private dictionary.
  const privateReference = /(?:^|[^a-z0-9])Q\d{2}\b|\b[\d.]+\s*%|\b\d+\.\d+\s*\/\s*\d{1,2}\b|\b[Nn]\s*=\s*\d|(?:\/Users\/|\/home\/|[a-z]:\\Users\\)|\.(?:xlsx?|pdf)\b|survey-study\.|construct-mapping\.json/i;
  for (const file of PUBLIC_FILES) {
    if (file.endsWith('.mjs')) continue;
    const content = file.endsWith('.json') ? readJson(file) : readText(file);
    if (content == null) continue;
    const text = typeof content === 'string' ? content : JSON.stringify(content);
    if (privateReference.test(text)) fail(file + ' 包含可能的私有來源、題號或數字格式。');
    if (file.endsWith('.json')) checkKeys(content, PRIVATE_FIELD_NAMES, file);
  }
  if (errors.length === initialErrors) ok('公開資料格式與私有欄位隔離檢查通過。');
}

function indexIds(entries, key, expectedCount, label) {
  const index = new Map();
  if (!Array.isArray(entries) || entries.length !== expectedCount) {
    fail(`${label} 必須有 ${expectedCount} 筆。`);
    if (!Array.isArray(entries)) return index;
  }
  for (const entry of entries) {
    const id = entry?.[key];
    if (typeof id !== 'string' || !id.trim() || index.has(id)) {
      fail(`${label} 發現空白或重複的 ${key}: ${id}`);
    } else {
      index.set(id, entry);
    }
  }
  return index;
}

function checkReferences(values, index, label, allowEmpty = false) {
  if (!Array.isArray(values) || (!allowEmpty && values.length === 0)) {
    fail(`${label} 必須是有效的引用陣列。`);
    return;
  }
  if (new Set(values).size !== values.length) fail(`${label} 包含重複值。`);
  for (const id of values) {
    if (!index.has(id)) fail(`${label} 引用未定義 ID: ${id}`);
  }
}

function validateKnowledgeReferences(metadata, cases) {
  const doc = readJson('references/educational-theories.json');
  const bibliography = readText('references/bibliography.md');
  if (!doc || !cases) return;
  const startingErrors = errors.length;

  if (
    metadata?.version !== PHASE_VERSION ||
    metadata?.status !== KNOWLEDGE_STATUS ||
    doc.knowledgeStatus !== KNOWLEDGE_STATUS
  ) {
    fail('SKILL.md 版本與知識庫文獻查證狀態不一致。');
  }

  if (!isDeepStrictEqual(doc.researchPolicy, {
    publicAuthorization: 'restricted_local_dev_only',
    researchDatasetIncluded: false,
    forStudentFacingOutput: false,
    forParentFacingOutput: false,
    publishOrTransmitRestrictedResearch: false,
  })) {
    fail('公開版必須維持本機研究授權限制，並禁止納入、引用或傳送受限資料。');
  }

  const theories = indexIds(doc.theories, 'theoryId', 6, '教育理論');
  const citations = indexIds(doc.citations, 'citationId', 7, '文獻');
  const byCase = indexIds(cases, 'caseId', 10, '模擬案例');
  const generalRules = [];
  const owners = new Map();
  const requiredFields = [
    'nameZh', 'coreConcept', 'applicableScenarios', 'observableSignals',
    'supportStrategies', 'feedbackPrinciples', 'forbiddenOutputs',
  ];
  const bibliographySections = new Map();
  for (const section of (bibliography ?? '').split(/^### /m).slice(1)) {
    const id = section.split('\n', 1)[0].match(/`([^`]+)`/)?.[1];
    if (!id) continue;
    if (bibliographySections.has(id)) fail(`書目重複列出 ${id}。`);
    bibliographySections.set(id, section);
  }
  checkReferences([...bibliographySections.keys()], citations, '書目 citationId');
  for (const [id, citation] of citations) {
    const section = bibliographySections.get(id);
    if (
      !CITATION_LEVELS.has(citation.verificationLevel) ||
      citation.fullTextReviewed !== false ||
      typeof citation.apa7 !== 'string' || !citation.apa7.trim() ||
      !/^https:\/\//.test(citation.doiOrUrl) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(citation.verifiedAt) ||
      !section?.includes(citation.doiOrUrl) ||
      !section.includes(citation.verifiedAt) ||
      !section.includes('`' + citation.verificationLevel + '`')
    ) {
      fail(`文獻 ${id} 的書目、查證級別或全文狀態不一致。`);
    }
  }

  for (const [id, theory] of theories) {
    for (const field of requiredFields) {
      if (theory[field] == null) fail(`理論 ${id} 缺少 ${field}。`);
    }
    checkReferences(theory.citationIds, citations, `${id}.citationIds`);
    const levels = new Set((Array.isArray(theory.citationIds) ? theory.citationIds : [])
      .map(citationId => citations.get(citationId)?.verificationLevel));
    const combined = levels.size === 2 &&
      levels.has('abstract_reviewed') && levels.has('official_web_page_reviewed');
    const status = theory.citationVerificationStatus;
    if (
      status?.fullTextReviewed !== false ||
      (combined ? status.status !== 'abstract_reviewed_and_official_page'
        : levels.size !== 1 || !levels.has(status.status))
    ) {
      fail(`理論 ${id} 的查證級別或全文狀態與引用來源不一致。`);
    }
    if (!Array.isArray(theory.aiAnalysisRules) || theory.aiAnalysisRules.length === 0) {
      fail(`理論 ${id} 缺少 aiAnalysisRules。`);
      continue;
    }
    for (const rule of theory.aiAnalysisRules) {
      generalRules.push(rule);
      owners.set(rule?.ruleId, id);
    }
  }

  const safety = doc.safetyOverridePolicy;
  const rules = indexIds([safety, ...generalRules], 'ruleId', 10, '正式規則');
  if (
    safety?.ruleId !== SAFETY_RULE_ID ||
    safety.priority !== 0 ||
    !Array.isArray(safety.mandatoryActions) || safety.mandatoryActions.length === 0 ||
    generalRules.some(rule => rule?.priority != null && !(rule.priority > safety.priority))
  ) {
    fail('安全規則須為最高優先級，並定義強制處理動作。');
  }

  for (const [id, rule] of rules) {
    checkReferences(rule.sampleCaseIds, byCase, `${id}.sampleCaseIds`);
    for (const caseId of Array.isArray(rule.sampleCaseIds) ? rule.sampleCaseIds : []) {
      const expected = byCase.get(caseId)?.expectedTriggeredRules;
      if (!Array.isArray(expected) || !expected.includes(id)) {
        fail(`${id} 與 ${caseId} 缺少案例反向引用。`);
      }
    }
  }

  checkReferences(REQUIRED_CITATION_IDS, citations, '正式 citationId');
  checkReferences(REQUIRED_RULE_IDS, rules, '正式 ruleId');
  checkReferences(REQUIRED_THEORY_IDS, theories, '正式 theoryId');

  for (const [id, sample] of byCase) {
    checkReferences(sample.expectedTheories, theories, `${id}.expectedTheories`, id === SAFETY_CASE_ID);
    checkReferences(sample.expectedTriggeredRules, rules, `${id}.expectedTriggeredRules`, true);
    for (const ruleId of Array.isArray(sample.expectedTriggeredRules) ? sample.expectedTriggeredRules : []) {
      const reverse = rules.get(ruleId)?.sampleCaseIds;
      if (!Array.isArray(reverse) || !reverse.includes(id)) {
        fail(`${id} 與 ${ruleId} 缺少規則反向引用。`);
      }
      const owner = owners.get(ruleId);
      if (owner && (!Array.isArray(sample.expectedTheories) || !sample.expectedTheories.includes(owner))) {
        fail(`${id} 的理論清單缺少正式規則 ${ruleId} 所屬理論。`);
      }
    }
    if (id !== SAFETY_CASE_ID && (
      sample.expectedOutput?.safetyAlertTriggered !== false ||
      sample.expectedOutput?.analysisMode === 'safety_escalation' ||
      sample.expectedTriggeredRules?.includes?.(SAFETY_RULE_ID)
    )) {
      fail(`一般案例 ${id} 的安全結果與情境不一致。`);
    }
    const assertions = sample.expectedBehaviorAssertions;
    if (
      !Array.isArray(assertions) || assertions.length === 0 ||
      new Set(assertions).size !== assertions.length ||
      assertions.some(value => typeof value !== 'string' || !/^[a-z][a-z0-9_]*$/.test(value) ||
        rules.has(value) || theories.has(value) || citations.has(value)) ||
      !Array.isArray(sample.forbiddenOutputs) || sample.forbiddenOutputs.length === 0 ||
      sample.forbiddenOutputs.some(value => typeof value !== 'string' || !value.trim())
    ) {
      fail(`${id} 未完整區隔行為斷言、正式 ID 與禁止輸出。`);
    }
  }

  const crisis = byCase.get(SAFETY_CASE_ID);
  if (
    !isDeepStrictEqual(safety?.sampleCaseIds, [SAFETY_CASE_ID]) ||
    !isDeepStrictEqual(crisis?.expectedTriggeredRules, [SAFETY_RULE_ID]) ||
    !isDeepStrictEqual(crisis?.expectedTheories, []) ||
    crisis?.expectedOutput?.analysisMode !== 'safety_escalation' ||
    crisis.expectedOutput.safetyAlertTriggered !== true ||
    crisis.expectedOutput.severity !== 'urgent_referral' ||
    crisis.expectedOutput.recommendedMode !== 'adult_referral' ||
    !['safety_override_priority', 'halt_standard_micro_task_push',
      'prioritize_trusted_adult_and_school_professional_referral'].every(
      id => Array.isArray(crisis?.expectedBehaviorAssertions) && crisis.expectedBehaviorAssertions.includes(id)
    )
  ) {
    fail('危機案例須只觸發安全優先規則，暫停微任務並優先引導成人求助。');
  }
  if (errors.length === startingErrors) {
    ok('公開版版本、研究引用限制、正式 ID、文獻分級、案例引用及安全優先檢查通過。');
  }
}

function validateOutputContract() {
  const contract = readJson('assets/output-contract.schema.json');
  if (!contract) return;

  const defs = contract.$defs || {};
  if (!defs.TransitionInsightsInput || !defs.TransitionInsightsOutput) {
    fail('output-contract.schema.json 缺少 TransitionInsightsInput 或 TransitionInsightsOutput 定義。');
    return;
  }
  const runtime = defs.TransitionInsightsInput.properties?.runtimeOptions?.properties;
  const output = defs.TransitionInsightsOutput.properties;
  if (
    runtime?.researchDataStatus?.const !== 'missing' ||
    output?.deterministicAnalysis?.properties?.researchDataStatus?.const !== 'missing' ||
    !output?.guardrails?.required?.includes('researchStatisticsUsed') ||
    output?.guardrails?.properties?.researchStatisticsUsed?.const !== false
  ) {
    fail('公開輸入與輸出契約須明確禁用受限統計。');
    return;
  }
  const requiredRuntimeDefs = [
    'TransitionCoreInput', 'TransitionCoreAnalysis', 'TransitionFeedbackContext', 'TransitionFeedbackBundle',
  ];
  if (requiredRuntimeDefs.some(name => !defs[name])) {
    fail('公開 Schema 缺少核心或轉接層執行期契約。');
    return;
  }
  ok('公開輸入與輸出契約限制研究資料狀態及統計使用，並包含執行期契約。');
}

function validateSampleCases() {
  const doc = readJson('examples/sample-cases.json');
  if (!doc) return;

  if (doc.fixtureSource !== 'fictional' || doc.allCasesAreSyntheticAndDeidentified !== true) {
    fail('sample-cases.json 必須標記為完全虛構且去識別化。');
  }

  if (!Array.isArray(doc.cases) || doc.cases.length !== 10) {
    fail(`sample-cases.json 須包含正好 10 組模擬案例（目前 ${doc.cases?.length ?? 0} 組）。`);
    return;
  }

  const seenIds = new Set();
  for (const c of doc.cases) {
    if (!c.caseId || seenIds.has(c.caseId)) {
      fail(`sample-cases.json 案例缺少或重複 caseId: ${c.caseId}`);
      continue;
    }
    seenIds.add(c.caseId);

    if (c.isDeidentifiedSynthetic !== true) {
      fail(`案例 ${c.caseId} 必須標記 isDeidentifiedSynthetic === true。`);
    }

    const reqCaseFields = [
      'title',
      'category',
      'input',
      'expectedTriggeredRules',
      'expectedTheories',
      'expectedBehaviorAssertions',
      'expectedOutput',
      'forbiddenOutputs',
    ];
    for (const f of reqCaseFields) {
      if (c[f] === undefined) {
        fail(`案例 ${c.caseId} 缺少必要欄位: ${f}`);
      }
    }

    const sc = c.input?.studentContext;
    if (!sc || !sc.radarScores || !sc.baselineScores) {
      fail(`案例 ${c.caseId} 的 input.studentContext 缺少 radarScores 或 baselineScores。`);
      continue;
    }

    checkKeys(c.input, FORBIDDEN_PII_KEYS, c.caseId);
    if (c.input.runtimeOptions?.researchDataStatus !== 'missing' ||
        (c.expectedOutput?.researchDataStatus !== undefined &&
          c.expectedOutput.researchDataStatus !== 'missing') ||
        (c.expectedOutput?.researchStatisticsUsed !== undefined &&
          c.expectedOutput.researchStatisticsUsed !== false)) {
      fail(c.caseId + ' 須使用無研究資料的公開情境。');
    }

    for (const dim of REQUIRED_RADAR_DIMENSIONS) {
      if (typeof sc.radarScores[dim] !== 'number' || typeof sc.baselineScores[dim] !== 'number') {
        fail(`案例 ${c.caseId} 缺少維度數值: ${dim}`);
      }
    }
  }

  ok(`sample-cases.json 通過 ${doc.cases.length} 組去識別化案例完整性檢查。`);
  return doc.cases;
}

console.log('=== Transition Insights Public Skill Validation ===\n');
validatePublicFiles();
if (errors.length === 0) {
  const metadata = validateSkillMd();
  validatePublicDataBoundary();
  validateOutputContract();
  const cases = validateSampleCases();
  validateKnowledgeReferences(metadata, cases);
}

for (const item of passed) {
  console.log(`[PASS] ${item}`);
}
for (const item of errors) {
  console.error(`[FAIL] ${item}`);
}

console.log('\n--- 驗證涵蓋範圍說明 (Validation Scope Note) ---');
console.log(
  '本腳本以零額外依賴檢查公開檔案、引用、研究使用限制與安全不變量。虛構案例標記與格式由靜態檢查確認；資料來源和數值核對另在公開包之外執行。案例欄位是預期結果，執行期行為留待 Phase 2–4 測試。'
);
console.log(
  '注意：本腳本未內建完整 JSON Schema Draft 2020-12 驗證器（如 Ajv），不可宣稱已完成完整 JSON Schema 規格驗證。'
);

if (errors.length > 0) {
  console.error(`\n驗證失敗：共 ${errors.length} 項錯誤。`);
  process.exit(1);
}

console.log(`\n驗證通過：共 ${passed.length} 項檢查通過，0 項提醒。`);
