import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const baseFiles = ['.env.agent', '.env.e2e', '.env', '.env.local'];
const targetKeys = ['GEMINI_API_KEY', 'GROQ_API_KEY', 'NVIDIA_API_KEY', 'GITHUB_MODELS_TOKEN', 'OPENROUTER_API_KEY'];

// Find variant files like .env.agent.txt, .env.agent.env, .env.txt etc.
const allEntries = fs.readdirSync(root, { withFileTypes: true });
const variants = [];
for (const e of allEntries) {
  if (!e.isFile()) continue;
  const name = e.name;
  for (const base of baseFiles) {
    if (name === base) continue;
    if (name.startsWith(base + '.') || name === base + '.txt' || name === base + '.env') {
      variants.push(name);
    }
  }
  // also catch .env.agent.txt style where base+extra ext
  if (/^\.env(\.[a-zA-Z0-9_-]+)+\.(txt|env)$/i.test(name) && !baseFiles.includes(name) && !variants.includes(name)) {
    variants.push(name);
  }
}
const filesToCheck = [...baseFiles, ...variants].filter((f, i, a) => a.indexOf(f) === i);

function parseEnvFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const entries = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const idx = t.indexOf('=');
    if (idx === -1) continue;
    const key = t.slice(0, idx);
    const rawValue = t.slice(idx + 1);
    entries.push({ key, rawValue, line });
  }
  return entries;
}

const results = [];
const caseIssues = [];
const quoteSpaceIssues = [];
const foundByKey = {};

for (const file of filesToCheck) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) continue;
  let entries;
  try { entries = parseEnvFile(full); } catch { continue; }
  for (const { key, rawValue } of entries) {
    const trimmedKey = key.trim();
    const upper = trimmedKey.toUpperCase();
    // case mismatch check
    for (const tk of targetKeys) {
      if (upper === tk && trimmedKey !== tk) {
        caseIssues.push({ file, found: trimmedKey, expected: tk });
      }
    }
    if (targetKeys.includes(trimmedKey)) {
      const val = rawValue; // don't trim for detection of space issues; but report length of actual value
      const hasLeadingSpace = /^\s/.test(val);
      const hasTrailingSpace = /\s$/.test(val);
      const hasLeadingQuote = /^['"]/.test(val.trimStart());
      const hasTrailingQuote = /['"]$/.test(val.trimEnd());
      if (hasLeadingSpace || hasTrailingSpace || hasLeadingQuote || hasTrailingQuote) {
        quoteSpaceIssues.push({ file, key: trimmedKey, leadingSpace: hasLeadingSpace, trailingSpace: hasTrailingSpace, leadingQuote: hasLeadingQuote, trailingQuote: hasTrailingQuote });
      }
      // normalize value for length/presence - strip surrounding quotes for length report? better report raw length minus nothing? 
      // "how many characters its value has" - report the trimmed-unquoted value length to be useful, but note issues separately.
      let norm = val;
      if ((norm.startsWith('"') && norm.endsWith('"')) || (norm.startsWith("'") && norm.endsWith("'"))) norm = norm.slice(1, -1);
      norm = norm.trim();
      const present = norm.length > 0;
      if (present) {
        if (!foundByKey[trimmedKey]) foundByKey[trimmedKey] = [];
        foundByKey[trimmedKey].push({ file, length: norm.length });
      }
      results.push({ key: trimmedKey, present, length: norm.length, file });
    }
  }
}

// Report table
console.log('## Env key check');
console.log('| Key | Present | Value length | File |');
console.log('|---|---:|---:|---|');
for (const tk of targetKeys) {
  const hits = results.filter(r => r.key === tk && r.present);
  if (hits.length === 0) {
    // check if key exists but empty
    const empties = results.filter(r => r.key === tk && !r.present);
    if (empties.length > 0) {
      console.log(`| ${tk} | no (empty) | 0 | ${empties.map(e=>e.file).join(', ')} |`);
    } else {
      console.log(`| ${tk} | no | 0 | (not found) |`);
    }
  } else {
    for (const h of hits) {
      console.log(`| ${tk} | yes | ${h.length} | ${h.file} |`);
    }
  }
}

console.log('\n## Files checked');
for (const f of filesToCheck) {
  console.log(`- ${f}: ${fs.existsSync(path.join(root,f)) ? 'exists' : 'missing'}`);
}

if (caseIssues.length) {
  console.log('\n## Case issues');
  for (const c of caseIssues) console.log(`- ${c.file}: found "${c.found}" expected "${c.expected}"`);
} else {
  console.log('\n## Case issues\n- none');
}

if (quoteSpaceIssues.length) {
  console.log('\n## Quote/space issues');
  for (const q of quoteSpaceIssues) console.log(`- ${q.file} ${q.key}: leadingSpace=${q.leadingSpace} trailingSpace=${q.trailingSpace} leadingQuote=${q.leadingQuote} trailingQuote=${q.trailingQuote}`);
} else {
  console.log('\n## Quote/space issues\n- none');
}

// Summary for consolidation
console.log('\n## Consolidation candidates (found outside .env.agent)');
for (const tk of targetKeys) {
  const hits = (foundByKey[tk] || []).filter(h => h.file !== '.env.agent');
  if (hits.length > 0) console.log(`- ${tk}: ${hits.map(h=>h.file).join(', ')}`);
}
