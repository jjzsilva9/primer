#!/usr/bin/env node
// Cross-file content checks that zod schemas can't express. Schema validation
// itself runs first via `astro sync` (see package.json "check:content").
//
// Checks: duplicate `order` values, slug collisions, reserved module names,
// <Exercise id> references, globally unique exercise ids, internal links that
// point at pages which don't exist, and unused exercises (warning).
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { stripOrder, routes } from '../src/lib/slugs.mjs';

const ROOT = new URL('../src/content/courses/', import.meta.url).pathname;
const REPO = new URL('..', import.meta.url).pathname;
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
    modOrders.push([m.order, md]);
    const lessonFiles = ls(mdir, (f) => f.endsWith('.mdx'));
    if (lessonFiles.length === 0) warn(mdir, 'module has no lessons');
    const lOrders = [];
    const lSlugs = [];
    for (const lf of lessonFiles) {
      const file = join(mdir, lf);
      const { data, body } = frontmatter(file);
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
  if (/^\s*import\s/m.test(body)) warn(file, 'MDX imports are unnecessary — Quiz, Exercise, Callout and Step are available automatically');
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

// ── Report ─────────────────────────────────────────────────────────────────
for (const w of warnings) console.warn(`warning  ${w}`);
for (const e of errors) console.error(`error    ${e}`);
const summary = `${courses.length} course(s), ${docs.length} MDX file(s), ${exerciseFiles.size} exercise(s), ${knownRoutes.size} page(s) known`;
if (errors.length) {
  console.error(`\n✗ check:content failed with ${errors.length} error(s) — ${summary}`);
  process.exit(1);
}
console.log(`✓ check:content passed — ${summary}${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
