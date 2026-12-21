#!/usr/bin/env node
// Prose linter for lesson content: flags phrasing that reads as padded or
// machine-written (see .claude/skills/build-pathway/references/writing-style.md).
//
//   npm run lint:prose                 # every course under src/content/courses
//   npm run lint:prose -- <files|dirs> # only these
//   npm run lint:prose -- --strict     # exit 1 on any warning (default: only errors fail)
//
// Scans MDX bodies + frontmatter and the text fields of course YAML
// (descriptions, prompts, hints, questions, explanations). Code, maths and
// inline code are ignored. Hits are symptoms: rewrite the sentence, don't just
// swap the word.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const strict = args.includes('--strict');
const targets = args.filter((a) => !a.startsWith('--'));

// [regex, message, level]  level: 'error' fails the run; 'warn' only with --strict
const RULES = [
  // Throat-clearing and signposting
  [/\bin this (lesson|section|module|course|chapter),? (we|you)('ll| will| are going to)\b/i, 'Signposting. Start with the first real sentence; objectives are already shown.', 'error'],
  [/\b(let'?s|let us) (dive|delve|explore|take a (closer )?look|unpack|break (it|this) down|get started|begin)\b/i, 'Throat-clearing. Delete and start with the content.', 'error'],
  [/\bwithout further ado\b|\bbuckle up\b|\bin today'?s (world|landscape)\b/i, 'Filler opener.', 'error'],
  [/^(in (summary|conclusion)|to (sum up|summari[sz]e|recap)|overall),/im, 'Section-ending summary. Delete it; end with a bridge to what comes next.', 'error'],
  // Grandiose / vague vocabulary
  [/\b(delve|delves|delving|tapestry|testament to|realm of|landscape of|navigat(e|ing) the (world|complexities)|game[- ]changer|unlock(s|ing)? the (power|potential|secrets)|harness(es|ing)? the power|paramount|pivotal|groundbreaking|cutting[- ]edge|seamless(ly)?|ever[- ]evolving)\b/i, 'Grandiose or vague wording. Use the plain, specific word or show the thing.', 'error'],
  [/\b(plays|play) an? (crucial|vital|key|pivotal|important|central|significant) role\b/i, 'Importance framing. Show what it does instead (a number, a consequence).', 'error'],
  [/\b(crucial|vital|essential|powerful|robust|leverage[sd]?|intricate|nuanced|comprehensive|myriad|plethora|multifaceted|holistic)\b/i, 'Vague intensifier. Is there a specific claim or number instead?', 'warn'],
  [/\b(it'?s|it is) (important|worth|crucial|essential) to (note|remember|mention|understand|recogni[sz]e) that\b/i, 'Empty preamble. State the point directly.', 'error'],
  [/^(furthermore|moreover|additionally|importantly|notably|interestingly|ultimately|essentially|basically),/im, 'Empty transition. Start with the point, or name the actual link ("Because of this…").', 'warn'],
  // Structures
  [/\bnot (just|only|merely|simply) (a|an|the)?\s*[\w-]+(\s[\w-]+){0,4}\s*[—–-]{1,2}\s*it'?s\b/i, 'Negative parallelism ("not just X — it\'s Y"). Say the one true thing.', 'error'],
  [/\bisn'?t (just|only|merely) [^.]{1,60}[,;—–]\s*(it'?s|but)\b/i, 'Negative parallelism. Say the one true thing.', 'warn'],
  [/\?\s+(and|but|so) (why|what|how)\b[^?]{0,80}\?/i, 'Rhetorical question pile-up. Keep at most one real question.', 'warn'],
  // Tone
  [/\b(don'?t worry|no need to worry|fear not|rest assured)\b/i, 'Reassurance. Make it simple instead of saying it is.', 'error'],
  [/\b(great job|well done|awesome|amazing|fantastic|you'?ve got this|you nailed it)\b/i, 'Cheerleading. Feedback should be about the maths or code.', 'error'],
  [/\b(simply|just|easily|obviously|clearly|of course|trivially)\b/i, 'Minimising word. If it isn\'t obvious to the learner, this word hurts; if it is, the word is padding.', 'warn'],
  [/\bimagine (you'?re|you are|that you)\b/i, '"Imagine…" opener. State the situation directly; use sparingly.', 'warn'],
  [/\b(can|may|might) (sometimes|often|potentially|possibly)\b|\bpotentially (can|could|may)\b/i, 'Hedge stack. State when it is true.', 'warn'],
  // Headings
  [/^#{2,4}\s*(overview|introduction|key (takeaways|concepts|points)|conclusion|summary|wrapping up|deep dive|final thoughts|recap)\s*$/im, 'Generic heading. Name the idea the section teaches.', 'error'],
  // Emoji
  [/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'Emoji in lesson text.', 'error'],
];

// Per-file density checks
const EM_DASH_PER_1000 = 6;   // em dashes per 1000 words
const BOLD_PER_1000 = 12;     // **bold** spans per 1000 words

function stripMdx(src) {
  return src
    .replace(/```[\s\S]*?```/g, ' ')          // fenced code
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')        // display maths
    .replace(/\$[^$\n]+\$/g, ' ')             // inline maths
    .replace(/`[^`\n]+`/g, ' ')               // inline code
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')    // MDX comments
    .replace(/^import .*$/gm, ' ');
}

const SKIP_KEYS = new Set(['starter', 'solution', 'code', 'id', 'slug', 'course', 'concept', 'teaches', 'assumes', 'revisits', 'prerequisites', 'packages', 'url', 'accent']);
function yamlText(node, key = '', out = []) {
  if (SKIP_KEYS.has(key)) return out;
  if (typeof node === 'string') out.push(node);
  else if (Array.isArray(node)) node.forEach((n) => yamlText(n, key, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) yamlText(v, k, out);
  return out;
}

function walk(p, files = []) {
  if (!existsSync(p)) return files;
  const st = statSync(p);
  if (st.isDirectory()) for (const f of readdirSync(p)) walk(join(p, f), files);
  else if (['.mdx', '.md', '.yaml', '.yml'].includes(extname(p))) files.push(p);
  return files;
}

const files = (targets.length ? targets : ['src/content/courses']).flatMap((t) => walk(resolve(ROOT, t)));
let errors = 0, warns = 0;

for (const file of files) {
  const raw = readFileSync(file, 'utf8');
  let text;
  if (extname(file) === '.mdx' || extname(file) === '.md') text = stripMdx(raw);
  else {
    try { text = yamlText(parseYaml(raw)).map(stripMdx).join('\n'); }
    catch { continue; }
  }
  const lines = text.split('\n');
  const hits = [];
  for (const [re, msg, level] of RULES) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    lines.forEach((line, i) => {
      for (const m of line.matchAll(g)) hits.push({ level, msg, match: m[0].trim(), line: i + 1 });
    });
  }
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const em = (text.match(/—/g) || []).length;
  if (words > 150 && (em / words) * 1000 > EM_DASH_PER_1000)
    hits.push({ level: 'warn', msg: `${em} em dashes in ${words} words. Use full stops, commas or colons.`, match: '—', line: 0 });
  const bold = (text.match(/\*\*[^*]+\*\*/g) || []).length;
  if (words > 150 && (bold / words) * 1000 > BOLD_PER_1000)
    hits.push({ level: 'warn', msg: `${bold} bold spans in ${words} words. Bold only a term where it's defined.`, match: '**', line: 0 });

  if (!hits.length) continue;
  const where = extname(file) === '.mdx' || extname(file) === '.md' ? '' : ' (YAML text; line numbers approximate)';
  console.log(`\n${relative(ROOT, file)}${where}`);
  for (const h of hits) {
    if (h.level === 'error') errors++; else warns++;
    const tag = h.level === 'error' ? 'error' : 'warn ';
    console.log(`  ${tag} ${h.line ? `L${String(h.line).padEnd(4)}` : '     '} "${h.match}": ${h.msg}`);
  }
}

console.log(`\nlint:prose: ${files.length} file(s), ${errors} error(s), ${warns} warning(s).`);
if (errors || (strict && warns)) process.exit(1);
