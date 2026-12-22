import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { lessonParts, moduleParts, stripOrder, routes } from './slugs.mjs';

export type Course = CollectionEntry<'courses'>;
export type Lesson = CollectionEntry<'lessons'>;

export interface LessonNode {
  entry: Lesson;
  course: string;
  module: string;
  slug: string;
  href: string;
  key: string; // progress key
  exerciseIds: string[];
}
export interface ModuleNode {
  id: string;
  slug: string;
  title: string;
  description?: string;
  order: number;
  lessons: LessonNode[];
}

const exerciseRe = /<Exercise\s+[^>]*id=["']([^"']+)["']/g;
export const exerciseIdsIn = (body = '') => [...body.matchAll(exerciseRe)].map((m) => m[1]);

export async function getCourses() {
  const all = await getCollection('courses', (c) => !c.data.draft);
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

export async function getCourseTree(courseId: string) {
  const course = await getEntry('courses', courseId);
  if (!course) throw new Error(`Unknown course ${courseId}`);
  const mods = (await getCollection('modules', (m) => m.id.startsWith(courseId + '/'))).sort((a, b) => a.data.order - b.data.order);
  const lessons = await getCollection('lessons', (l) => l.id.startsWith(courseId + '/') && !l.data.draft);

  const modules: ModuleNode[] = mods.map((m) => {
    const { module, moduleDir } = moduleParts(m.id);
    const ls = lessons
      .filter((l) => l.id.split('/')[1] === moduleDir)
      .sort((a, b) => a.data.order - b.data.order)
      .map((entry) => {
        const p = lessonParts(entry.id);
        return {
          entry,
          course: courseId,
          module: p.module,
          slug: p.lesson,
          href: routes.lesson(courseId, p.module, p.lesson),
          key: `lesson:${courseId}/${p.module}/${p.lesson}`,
          exerciseIds: exerciseIdsIn(entry.body),
        };
      });
    return { id: m.id, slug: module, title: m.data.title, description: m.data.description, order: m.data.order, lessons: ls };
  });

  const projects = (await getCollection('projects', (p) => p.id.startsWith(courseId + '/')))
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => {
      const slug = stripOrder(entry.id.split('/')[1]);
      return { entry, slug, href: routes.project(courseId, slug), exerciseIds: exerciseIdsIn(entry.body) };
    });

  const tests = (await getCollection('tests', (t) => t.id.startsWith(courseId + '/')))
    .sort((a, b) => a.data.order - b.data.order)
    .map((entry) => {
      const slug = entry.id.split('/')[1];
      return { entry, slug, id: entry.id, href: routes.test(courseId, slug) };
    });

  const glossary = (await getCollection('glossary')).find((g) => g.id === courseId);
  const flat = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })));
  const minutes = flat.reduce((s, l) => s + l.entry.data.minutes, 0);

  return { course, modules, flat, projects, tests, glossary, minutes };
}

export type CourseTree = Awaited<ReturnType<typeof getCourseTree>>;

// ── Pathways and the concept ledger ────────────────────────────────────────

/** Concepts a course teaches/assumes, merged from course, module and lesson declarations. */
export async function getLedger(courseId: string) {
  const course = await getEntry('courses', courseId);
  if (!course) throw new Error(`Unknown course ${courseId}`);
  const mods = await getCollection('modules', (m) => m.id.startsWith(courseId + '/'));
  const lessons = await getCollection('lessons', (l) => l.id.startsWith(courseId + '/') && !l.data.draft);
  const teaches = new Set(course.data.teaches);
  const assumes = new Set(course.data.assumes);
  for (const x of [...mods, ...lessons]) {
    x.data.teaches.forEach((c) => teaches.add(c));
    x.data.assumes.forEach((c) => assumes.add(c));
  }
  teaches.forEach((c) => assumes.delete(c)); // taught earlier in the same course
  return { teaches: [...teaches], assumes: [...assumes], revisits: [...course.data.revisits] };
}

export async function getConceptMap() {
  const all = await getCollection('concepts');
  return new Map(all.map((c) => [c.id, c.data]));
}

export async function getPathways() {
  const all = await getCollection('pathways', (p) => !p.data.draft);
  return all.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

export async function getPathwayTree(pathwayId: string) {
  const pathway = await getEntry('pathways', pathwayId);
  if (!pathway) throw new Error(`Unknown pathway ${pathwayId}`);
  const steps = await Promise.all(
    pathway.data.steps.map(async (s, i) => {
      const tree = await getCourseTree(s.course);
      const ledger = await getLedger(s.course);
      return { ...s, index: i, tree, ledger, draft: tree.course.data.draft, keys: tree.flat.map((l) => l.key) };
    }),
  );
  const minutes = steps.reduce((t, s) => t + s.tree.minutes, 0);
  return { pathway, steps, minutes };
}

/** Pathways that contain a course, with its position and neighbours. */
export async function pathwaysForCourse(courseId: string) {
  const out = [];
  for (const p of await getPathways()) {
    const i = p.data.steps.findIndex((s) => s.course === courseId);
    if (i === -1) continue;
    const title = async (id?: string) => {
      const e = id ? await getEntry('courses', id) : undefined;
      return e ? e.data.title + (e.data.draft ? ' (coming soon)' : '') : undefined;
    };
    const isDraft = async (id?: string) => Boolean(id && (await getEntry('courses', id))?.data.draft);
    const prev = p.data.steps[i - 1]?.course;
    const next = p.data.steps[i + 1]?.course;
    out.push({ pathway: p, index: i, total: p.data.steps.length, why: p.data.steps[i].why, prev, prevTitle: await title(prev), next: (await isDraft(next)) ? undefined : next, nextTitle: await title(next) });
  }
  return out;
}

/** concept id -> ids of (non-draft) courses that teach it. */
export async function getTeachers() {
  const map = new Map<string, string[]>();
  for (const c of await getCourses()) {
    for (const k of (await getLedger(c.id)).teaches) map.set(k, [...(map.get(k) ?? []), c.id]);
  }
  return map;
}

const STRAND_COLOURS = ['#D7392B', '#1E9E5A', '#2E5BFF', '#E8890C', '#8E44AD', '#00838F'];

/** Everything a themed pathway view needs, plus the JSON consumed by pathway-state.ts. */
export async function getPathwayView(pathwayId: string) {
  const { pathway, steps, minutes } = await getPathwayTree(pathwayId);
  const concepts = await getConceptMap();
  const d = pathway.data;
  const strands = d.strands.length ? d.strands : [{ id: 'main', name: 'Main line' }];
  const strandList = strands.map((s, i) => ({ ...s, color: s.color ?? STRAND_COLOURS[i % STRAND_COLOURS.length] }));
  const view = await Promise.all(steps.map(async (s, i) => {
    const c = s.tree.course.data;
    const hours = c.estimated_hours ?? Math.round((s.tree.minutes / 60) * 10) / 10;
    const lessons = s.tree.flat.map((l, j) => ({
      key: l.key,
      title: l.entry.data.title,
      href: l.href,
      minutes: l.entry.data.minutes,
      exercises: l.exerciseIds.length,
      number: `${i + 1}.${j + 1}`,
      module: l.moduleTitle,
    }));
    let preview: string | null = null;
    for (const l of s.tree.flat) {
      if (!l.exerciseIds.length) continue;
      const ex = await getEntry('exercises', l.exerciseIds[0]);
      if (ex) { preview = ex.data.starter.trim().split('\n').slice(0, 7).join('\n'); break; }
    }
    const prereqSteps = c.prerequisites.map((p) => steps.findIndex((x) => x.course === p)).filter((x) => x >= 0);
    return {
      index: i,
      course: s.course,
      title: c.title,
      subtitle: c.subtitle,
      why: s.why,
      href: routes.course(s.course),
      draft: s.draft,
      hours,
      modules: s.tree.modules.map((m) => ({ title: m.title, lessons: m.lessons.length })),
      lessons,
      keys: s.keys,
      projects: s.tree.projects.length,
      tests: s.tree.tests.length,
      teaches: s.ledger.teaches.map((k) => concepts.get(k)?.name ?? k),
      assumes: s.ledger.assumes,
      strand: s.strand ?? strandList[0].id,
      prereqSteps,
      preview,
      firstTest: s.tree.tests[0] ? { title: s.tree.tests[0].entry.data.title, href: s.tree.tests[0].href, questions: s.tree.tests[0].entry.data.questions.length } : null,
      firstProject: s.tree.projects[0] ? { title: s.tree.projects[0].entry.data.title, href: s.tree.projects[0].href } : null,
    };
  }));
  const totalHours = d.estimated_hours ?? Math.round(view.reduce((h, s) => h + s.hours, 0) * 10) / 10;
  const totalLessons = view.reduce((n, s) => n + s.lessons.length, 0);
  // A pathway that continues another one links to it instead of listing entry knowledge.
  const entry = d.builds_on.length ? [] : d.entry_assumes.map((k) => concepts.get(k)?.name ?? k);
  const all = await getPathways();
  const buildsOn = d.builds_on.flatMap((id) => {
    const p = all.find((x) => x.id === id);
    return p ? [{ title: p.data.title, href: routes.pathway(id) }] : [];
  });
  const leadsTo = all.filter((p) => p.data.builds_on.includes(pathwayId)).map((p) => ({ title: p.data.title, href: routes.pathway(p.id) }));
  return { pathway, d, steps: view, strands: strandList, totalHours, totalLessons, minutes, entry, buildsOn, leadsTo };
}

export type PathwayView = Awaited<ReturnType<typeof getPathwayView>>;

/** JSON for data-steps (hrefs must already include the base path). */
export function stepsJson(v: PathwayView, url: (p: string) => string) {
  return JSON.stringify(
    v.steps.map((s) => ({
      course: s.course,
      title: s.title,
      href: url(s.href),
      keys: s.keys,
      lessons: s.lessons.map((l) => ({ key: l.key, title: l.title, href: url(l.href), meta: `Lesson ${l.number} · ${l.minutes} min${l.exercises ? ` · ${l.exercises} exercise${l.exercises > 1 ? 's' : ''}` : ''}` })),
    })),
  );
}
