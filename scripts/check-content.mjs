#!/usr/bin/env node
// Cross-file content checks that zod schemas can't express. Schema validation
// itself runs first via `astro sync` (see package.json "check:content").
//
// Checks: duplicate `order` values, slug collisions, reserved module names,
// <Exercise id> references, globally unique exercise ids, internal links that
// point at pages which don't exist, unused exercises (warning), and the
// pathway / concept-ledger rules:
//   - every referenced course and concept exists
//   - no cycles in course prerequisites
//   - within a pathway, each concept a course assumes or revisits is taught by an
//     earlier course in the pathway or listed in the pathway's entry_assumes
//   - pathways listed in builds_on count as earlier steps
//   - within a pathway, no concept is taught by two courses (use `revisits`)
//   - <Recall course concept> points at a course that teaches that concept
//
// `node scripts/check-content.mjs --ledger` also prints the pathway/concept map
// (used by the build-pathway skill to see what already exists).
import { fileURLToPath } from 'node:url';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { stripOrder, routes } from '../src/lib/slugs.mjs';

const ROOT = fileURLToPath(new URL('../src/content/courses/', import.meta.url));
const CONTENT = fileURLToPath(new URL('../src/content/', import.meta.url));
const PRINT_LEDGER = process.argv.includes('--ledger');
const REPO = fileURLToPath(new URL('..', import.meta.url));
const RESERVED = new Set(['projects', 'tests', 'glossary']);
const errors = [];
const warnings = [];
const rel = (p) => relative(REPO, p);
const err = (file, msg) => errors.push(`${rel(file)}: ${msg}`);
const warn = (file, msg) => warnings.push(`${rel(file)}: ${msg}`);

const ls = (dir, filter = () => true) => (existsSync(dir) ? readdirSync(dir).filter(filter).sort() : []);
const isDir = (p) => statSync(p).isDirectory();
const yamlFile = (p) => {
  try {
    return parseYaml(readFileSync(p, 'utf8')) ?? {};
  } catch (e) {
    err(p, `invalid YAML: ${e.message}`);
    return {};
  }
};
const frontmatter = (p) => {
  const src = readFileSync(p, 'utf8');
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) {
    err(p, 'missing frontmatter block');
    return { data: {}, body: src };
  }
  try {
    return { data: parseYaml(m[1]) ?? {}, body: src.slice(m[0].length) };
  } catch (e) {
    err(p, `invalid frontmatter YAML: ${e.message}`);
    return { data: {}, body: src };
  }
};
const dupes = (items, what, file) => {
  const seen = new Map();
  for (const [key, name] of items) {
    if (seen.has(key)) err(file(name), `duplicate ${what} ${JSON.stringify(key)} (also used by ${seen.get(key)})`);
    else seen.set(key, name);
  }
};

// ── Gather everything ──────────────────────────────────────────────────────
const knownRoutes = new Set([routes.home()]);
const anchors = new Map(); // route -> Set of ids (glossary terms)
const exerciseFiles = new Map(); // id -> file
const docs = []; // { file, body } MDX files whose links/exercises we check
const yamlTexts = []; // { file, text } YAML whose links we check
const termSlug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const ledgers = new Map(); // course -> { teaches, assumes, revisits, prerequisites, title, file, draft, teachSites }
const courses = ls(ROOT, (d) => isDir(join(ROOT, d)));
if (courses.length === 0) warnings.push('no courses found in src/content/courses/');

for (const course of courses) {
  const cdir = join(ROOT, course);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(course)) err(cdir, 'course folder name must be kebab-case (it becomes the URL)');
  if (!existsSync(join(cdir, 'course.yaml'))) {
    err(cdir, 'missing course.yaml');
    continue;
  }
  const courseYaml = yamlFile(join(cdir, 'course.yaml'));
  yamlTexts.push({ file: join(cdir, 'course.yaml'), text: JSON.stringify(courseYaml) });
  const L = {
    title: courseYaml.title ?? course,
    file: join(cdir, 'course.yaml'),
    draft: Boolean(courseYaml.draft),
    prerequisites: courseYaml.prerequisites ?? [],
    teaches: new Set(),
    assumes: new Set(courseYaml.assumes ?? []),
    revisits: new Set(courseYaml.revisits ?? []),
    teachSites: new Map(), // concept -> file that declares it
  };
  // course.yaml `teaches` is the planned summary; modules/lessons say where each concept is taught.
  const addLedger = (data, file) => {
    for (const c of data.teaches ?? []) {
      if (L.teachSites.has(c) && L.teachSites.get(c) !== file) err(file, `concept "${c}" is already taught in this course by ${rel(L.teachSites.get(c))} — teach each concept in one place`);
      L.teaches.add(c);
      L.teachSites.set(c, file);
    }
    for (const c of data.assumes ?? []) L.assumes.add(c);
  };
  for (const c of courseYaml.teaches ?? []) L.teaches.add(c);
  L.planned = new Set(courseYaml.teaches ?? []);
  ledgers.set(course, L);
  knownRoutes.add(routes.course(course));

  // modules + lessons
  const mdirs = ls(join(cdir, 'modules'), (d) => isDir(join(cdir, 'modules', d)));
  if (mdirs.length === 0) warn(cdir, 'course has no modules');
  const modOrders = [];
  const modSlugs = [];
  for (const md of mdirs) {
    const mdir = join(cdir, 'modules', md);
    const slug = stripOrder(md);
    if (RESERVED.has(slug)) err(mdir, `module folder name "${slug}" is reserved (clashes with /${slug}/ pages)`);
    modSlugs.push([slug, md]);
    if (!existsSync(join(mdir, 'module.yaml'))) {
      err(mdir, 'missing module.yaml');
      continue;
    }
    const m = yamlFile(join(mdir, 'module.yaml'));
    addLedger(m, join(mdir, 'module.yaml'));
    modOrders.push([m.order, md]);
    const lessonFiles = ls(mdir, (f) => f.endsWith('.mdx'));
    if (lessonFiles.length === 0) warn(mdir, 'module has no lessons');
    const lOrders = [];
    const lSlugs = [];
    for (const lf of lessonFiles) {
      const file = join(mdir, lf);
      const { data, body } = frontmatter(file);
      if (!data.draft) addLedger(data, file);
      lOrders.push([data.order, lf]);
      lSlugs.push([stripOrder(lf), lf]);
      if (!data.draft) knownRoutes.add(routes.lesson(course, slug, stripOrder(lf)));
      docs.push({ file, body, course });
    }
    dupes(lOrders, 'lesson order', (n) => join(mdir, n));
    dupes(lSlugs, 'lesson slug', (n) => join(mdir, n));
  }
  dupes(modOrders, 'module order', (n) => join(cdir, 'modules', n, 'module.yaml'));
  dupes(modSlugs, 'module slug', (n) => join(cdir, 'modules', n));

  // exercises
  for (const f of ls(join(cdir, 'exercises'), (f) => /\.ya?ml$/.test(f))) {
    const file = join(cdir, 'exercises', f);
    const id = f.replace(/\.ya?ml$/, '');
    if (!f.endsWith('.yaml')) err(file, 'exercise files must use the .yaml extension');
    if (exerciseFiles.has(id)) err(file, `exercise id "${id}" is also used by ${rel(exerciseFiles.get(id))} — ids must be unique across all courses`);
    exerciseFiles.set(id, file);
    yamlTexts.push({ file, text: JSON.stringify(yamlFile(file)) });
  }

  // projects
  const pOrders = [];
  const pfiles = ls(join(cdir, 'projects'), (f) => f.endsWith('.mdx'));
  for (const pf of pfiles) {
    const file = join(cdir, 'projects', pf);
    const { data, body } = frontmatter(file);
    pOrders.push([data.order, pf]);
    knownRoutes.add(routes.project(course, stripOrder(pf)));
    docs.push({ file, body, course });
    if (!/<Exercise\s/.test(body)) warn(file, 'project has no <Exercise> steps, so its progress can never be tracked');
  }
  dupes(pOrders, 'project order', (n) => join(cdir, 'projects', n));
  if (pfiles.length) knownRoutes.add(routes.projects(course));

  // tests
  const tfiles = ls(join(cdir, 'tests'), (f) => /\.ya?ml$/.test(f));
  for (const tf of tfiles) {
    const file = join(cdir, 'tests', tf);
    if (!tf.endsWith('.yaml')) err(file, 'test files must use the .yaml extension');
    knownRoutes.add(routes.test(course, tf.replace(/\.ya?ml$/, '')));
    yamlTexts.push({ file, text: JSON.stringify(yamlFile(file)) });
  }
  if (tfiles.length) knownRoutes.add(routes.tests(course));

  // glossary
  const gfile = join(cdir, 'glossary.yaml');
  if (existsSync(gfile)) {
    const g = yamlFile(gfile);
    const route = routes.glossary(course);
    knownRoutes.add(route);
    const ids = new Set();
    for (const t of g.terms ?? []) {
      const s = termSlug(String(t.term ?? ''));
      if (ids.has(s)) err(gfile, `duplicate glossary term "${t.term}"`);
      ids.add(s);
    }
    anchors.set(route, ids);
    yamlTexts.push({ file: gfile, text: JSON.stringify(g) });
  }

  // stray files
  for (const f of ls(cdir)) {
    if (!['course.yaml', 'glossary.yaml', 'modules', 'exercises', 'projects', 'tests'].includes(f) && !f.startsWith('.'))
      warn(join(cdir, f), 'unexpected file/folder in course directory (ignored by the site)');
  }
}

// ── Cross references ───────────────────────────────────────────────────────
const used = new Set();
const noCode = (s) => s.replace(/^(```|~~~)[\s\S]*?^\1/gm, '');
for (const { file, body: raw } of docs) {
  const body = noCode(raw);
  for (const m of body.matchAll(/<Exercise\b([^>]*)\/?>/g)) {
    const id = m[1].match(/id=["']([^"']+)["']/)?.[1];
    if (!id) err(file, `<Exercise> without a literal id="..." prop: ${m[0]}`);
    else if (!exerciseFiles.has(id)) err(file, `<Exercise id="${id}"> — no exercises/${id}.yaml found in any course`);
    else used.add(id);
  }
  if (/^\s*import\s/m.test(body)) warn(file, 'MDX imports are unnecessary — Quiz, Exercise, Callout, Step and Recall are available automatically');
}
for (const [id, file] of exerciseFiles) if (!used.has(id)) warn(file, `exercise "${id}" is not used by any lesson or project`);

// Internal links: Markdown [text](/path), href="/path", and the same inside YAML strings.
const linkRe = /\]\((\/[^)\s]*)\)|href=["'](\/[^"']*)["']/g;
const checkLink = (file, raw) => {
  const [pathPart, hash] = raw.split('#');
  let p = pathPart.split('?')[0];
  if (!p.endsWith('/') && !/\.[a-z0-9]+$/i.test(p)) p += '/';
  if (/\.[a-z0-9]+$/i.test(p)) {
    if (!existsSync(join(REPO, 'public', p))) err(file, `link to missing static file ${raw} (expected in public/)`);
    return;
  }
  if (!knownRoutes.has(p)) {
    err(file, `broken internal link ${raw}`);
    return;
  }
  if (hash && anchors.has(p) && !anchors.get(p).has(hash)) err(file, `link ${raw} — no glossary term with id "${hash}"`);
};
for (const { file, body } of docs) for (const m of noCode(body).matchAll(linkRe)) checkLink(file, m[1] ?? m[2]);
for (const { file, text } of yamlTexts) for (const m of text.replace(/\\"/g, '"').matchAll(linkRe)) checkLink(file, m[1] ?? m[2]);

// Draft courses have no pages: links to them are broken.
for (const [id, L] of ledgers) if (L.draft) for (const r of [...knownRoutes]) if (r.startsWith(`/courses/${id}/`)) knownRoutes.delete(r);

// ── Concept ledger, prerequisites and pathways ─────────────────────────────
const conceptsFile = join(CONTENT, 'concepts.yaml');
const conceptList = existsSync(conceptsFile) ? yamlFile(conceptsFile) : [];
if (!existsSync(conceptsFile)) err(conceptsFile, 'missing concept registry (a YAML list of {id, name, description})');
const concepts = new Map();
for (const c of Array.isArray(conceptList) ? conceptList : []) {
  if (!c?.id) { err(conceptsFile, `concept without an id: ${JSON.stringify(c)}`); continue; }
  if (concepts.has(c.id)) err(conceptsFile, `duplicate concept id "${c.id}"`);
  concepts.set(c.id, c);
}
const usedConcepts = new Set();
const checkConcepts = (file, list, field) => {
  for (const c of list) {
    usedConcepts.add(c);
    if (!concepts.has(c)) err(file, `${field}: unknown concept "${c}" — add it to src/content/concepts.yaml first`);
  }
};

// Per-course sanity
for (const [id, L] of ledgers) {
  // Drop assumptions satisfied within the course itself (taught in an earlier lesson).
  for (const c of L.teaches) L.assumes.delete(c);
  checkConcepts(L.file, L.teaches, 'teaches');
  checkConcepts(L.file, L.assumes, 'assumes');
  checkConcepts(L.file, L.revisits, 'revisits');
  for (const c of L.revisits) if (L.teaches.has(c)) err(L.file, `revisits "${c}" but also teaches it — a course either teaches or revisits a concept`);
  for (const p of L.prerequisites) {
    if (p === id) err(L.file, 'a course cannot be its own prerequisite');
    else if (!ledgers.has(p)) err(L.file, `prerequisites: unknown course "${p}"`);
  }
  if (!L.draft && L.teachSites.size > 0) {
    for (const c of L.planned) if (!L.teachSites.has(c)) warn(L.file, `teaches "${c}" in course.yaml, but no module or lesson declares it — add it to the lesson that teaches it`);
  }
  if (L.teaches.size === 0) warn(L.file, 'course teaches no concepts — add `teaches:` to its lessons (or course.yaml) so pathways can check coherence');
}

// Prerequisite cycles (DFS)
const state = new Map();
const stack = [];
const visit = (id) => {
  if (state.get(id) === 'done') return;
  if (state.get(id) === 'active') {
    const cyc = [...stack.slice(stack.indexOf(id)), id];
    err(ledgers.get(id).file, `prerequisite cycle: ${cyc.join(' → ')}`);
    return;
  }
  state.set(id, 'active');
  stack.push(id);
  for (const p of ledgers.get(id)?.prerequisites ?? []) if (ledgers.has(p)) visit(p);
  stack.pop();
  state.set(id, 'done');
};
for (const id of ledgers.keys()) visit(id);

const ancestors = (id, seen = new Set()) => {
  for (const p of ledgers.get(id)?.prerequisites ?? []) if (ledgers.has(p) && !seen.has(p)) { seen.add(p); ancestors(p, seen); }
  return seen;
};

// Courses outside every pathway: assumptions should be taught by a prerequisite.
const teachersOf = (c) => [...ledgers].filter(([, L]) => !L.draft && L.teaches.has(c)).map(([id]) => id);

// Pathways
const PDIR = join(CONTENT, 'pathways');
const pathways = [];
for (const f of ls(PDIR, (f) => /\.ya?ml$/.test(f))) {
  const file = join(PDIR, f);
  if (!f.endsWith('.yaml')) err(file, 'pathway files must use the .yaml extension');
  const id = f.replace(/\.ya?ml$/, '');
  const P = yamlFile(file);
  pathways.push({ id, file, data: P });
  knownRoutes.add(routes.pathway(id));
  yamlTexts.push({ file, text: JSON.stringify(P) });
}
if (pathways.length) knownRoutes.add(routes.pathways());
const coursesInPathways = new Set();
const homeOf = new Map(); // course -> first pathway that lists it
/** Courses of every pathway this one builds on, directly or not. */
function earlierSteps(P, seen = new Set()) {
  return (P.builds_on ?? []).flatMap((b) => {
    const B = pathways.find((x) => x.id === b)?.data;
    if (!B || seen.has(b)) return [];
    seen.add(b);
    return [...earlierSteps(B, seen), ...(B.steps ?? []).map((s) => s?.course)];
  });
}
for (const { id, file, data: P } of pathways) {
  const steps = (P.steps ?? []).map((s) => s?.course);
  const strandIds = new Set((P.strands ?? []).map((s) => s?.id));
  (P.steps ?? []).forEach((s, i) => {
    if (s?.strand && !strandIds.has(s.strand)) err(file, `step ${i + 1} (${s.course}): strand "${s.strand}" is not listed under strands`);
  });
  const entry = new Set(P.entry_assumes ?? []);
  checkConcepts(file, entry, 'entry_assumes');
  const known = new Set(entry); // concepts available before the current step
  const taughtBy = new Map(); // concept -> course in this pathway
  for (const b of P.builds_on ?? []) {
    if (b === id || !pathways.some((x) => x.id === b)) err(file, `builds_on: "${b}" is not another pathway`);
  }
  const earlier = earlierSteps(P, new Set([id]));
  for (const course of earlier) {
    if (steps.includes(course)) err(file, `course "${course}" is already in a pathway this one builds on`);
    ledgers.get(course)?.teaches.forEach((c) => { known.add(c); taughtBy.set(c, course); });
  }
  steps.forEach((course, i) => {
    const where = `step ${i + 1} (${course})`;
    if (!course) return err(file, `step ${i + 1} has no course`);
    coursesInPathways.add(course);
    if (homeOf.has(course) && homeOf.get(course) !== id) warn(file, `${where}: course is also in pathway "${homeOf.get(course)}" — keep it in one, and use builds_on or a foundations pathway for the overlap`);
    else homeOf.set(course, id);
    if (steps.indexOf(course) !== i) return err(file, `${where}: course appears twice in the pathway`);
    const L = ledgers.get(course);
    if (!L) return err(file, `${where}: unknown course "${course}"`);
    if (L.draft) warn(file, `${where}: course is a draft and is hidden on the site`);
    for (const p of L.prerequisites) {
      if (earlier.includes(p)) continue;
      const pi = steps.indexOf(p);
      if (pi === -1) warn(file, `${where}: prerequisite "${p}" is not in this pathway — learners may need to take it separately`);
      else if (pi > i) warn(file, `${where}: prerequisite "${p}" comes later (step ${pi + 1}) — reorder the steps`);
    }
    for (const c of L.assumes) {
      if (!known.has(c)) {
        const later = steps.slice(i + 1).find((s) => ledgers.get(s)?.teaches.has(c));
        err(file, `${where}: assumes "${c}" but no earlier step teaches it${later ? ` (it is taught later, by ${later} — reorder)` : ''} and it is not in entry_assumes`);
      }
    }
    for (const c of L.revisits) {
      if (!known.has(c)) err(file, `${where}: revisits "${c}" but no earlier step teaches it (revisits are for spaced review of earlier material)`);
    }
    for (const c of L.teaches) {
      if (taughtBy.has(c)) err(file, `${where}: concept "${c}" is taught again (already taught by ${taughtBy.get(c)}) — remove it from one course, or mark it \`revisits\` in ${course}`);
      else if (entry.has(c)) err(file, `${where}: teaches "${c}", which the pathway lists in entry_assumes — drop one`);
      else taughtBy.set(c, course);
    }
    L.teaches.forEach((c) => known.add(c));
  });
}

// Standalone courses (not in any pathway): softer checks.
for (const [id, L] of ledgers) {
  if (coursesInPathways.has(id) || L.draft) continue;
  const anc = ancestors(id);
  for (const c of L.assumes) {
    const t = teachersOf(c);
    if (t.length && !t.some((x) => anc.has(x))) warn(L.file, `assumes "${c}", taught by ${t.join(', ')}, which is not among this course's prerequisites`);
  }
}

// Same concept taught by several courses anywhere (fine across separate pathways, but worth knowing).
const allTeachers = new Map();
for (const [id, L] of ledgers) for (const c of L.teaches) allTeachers.set(c, [...(allTeachers.get(c) ?? []), id]);
for (const [c, ids] of allTeachers) if (ids.length > 1) warn(conceptsFile, `concept "${c}" is taught by ${ids.length} courses (${ids.join(', ')}) — consider sharing one course between pathways`);
for (const c of concepts.keys()) if (!usedConcepts.has(c)) warn(conceptsFile, `concept "${c}" is not used by any course or pathway`);

// <Recall course concept> references
for (const { file, body, course: from } of docs) {
  for (const m of body.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').matchAll(/<Recall\b([^>]*)>/g)) {
    const c = m[1].match(/course=["']([^"']+)["']/)?.[1];
    const k = m[1].match(/concept=["']([^"']+)["']/)?.[1];
    if (!c || !k) { err(file, `<Recall> needs literal course="..." and concept="..." props: ${m[0]}`); continue; }
    const L = ledgers.get(c);
    if (!L) { err(file, `<Recall course="${c}">: unknown course`); continue; }
    if (!L.teaches.has(k)) { err(file, `<Recall course="${c}" concept="${k}">: that course does not teach "${k}"`); continue; }
    const earlierInPathway = pathways.some(({ data }) => {
      const st = [...earlierSteps(data), ...(data.steps ?? []).map((s) => s?.course)];
      return st.includes(from) && st.indexOf(c) > -1 && st.indexOf(c) < st.indexOf(from);
    });
    if (c === from) warn(file, `<Recall> points at its own course — just link to the lesson instead`);
    else if (!ancestors(from).has(c) && !earlierInPathway) warn(file, `<Recall course="${c}">: "${c}" is neither a prerequisite of ${from} nor earlier in a shared pathway`);
  }
}

if (PRINT_LEDGER) {
  console.log('\n# Concept ledger\n');
  for (const { id, data: P } of pathways) {
    console.log(`Pathway ${id}: ${P.title}`);
    console.log(`  entry_assumes: ${(P.entry_assumes ?? []).join(', ') || '—'}`);
    (P.steps ?? []).forEach((s, i) => {
      const L = ledgers.get(s.course);
      console.log(`  ${i + 1}. ${s.course}${L ? '' : ' (MISSING)'}`);
      if (L) {
        console.log(`       teaches:  ${[...L.teaches].join(', ') || '—'}`);
        console.log(`       assumes:  ${[...L.assumes].join(', ') || '—'}`);
        if (L.revisits.size) console.log(`       revisits: ${[...L.revisits].join(', ')}`);
      }
    });
    console.log('');
  }
  const loose = [...ledgers.keys()].filter((id) => !coursesInPathways.has(id));
  if (loose.length) {
    console.log('Courses not in any pathway:');
    for (const id of loose) console.log(`  - ${id}: teaches ${[...ledgers.get(id).teaches].join(', ') || '—'}`);
    console.log('');
  }
  console.log(`Concept registry: ${concepts.size} concepts; untaught: ${[...concepts.keys()].filter((c) => !allTeachers.has(c)).join(', ') || '—'}\n`);
}

// ── Report ─────────────────────────────────────────────────────────────────
for (const w of warnings) console.warn(`warning  ${w}`);
for (const e of errors) console.error(`error    ${e}`);
const summary = `${pathways.length} pathway(s), ${courses.length} course(s), ${concepts.size} concept(s), ${docs.length} MDX file(s), ${exerciseFiles.size} exercise(s), ${knownRoutes.size} page(s) known`;
if (errors.length) {
  console.error(`\n✗ check:content failed with ${errors.length} error(s) — ${summary}`);
  process.exit(1);
}
console.log(`✓ check:content passed — ${summary}${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
