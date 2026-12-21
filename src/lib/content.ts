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

  const glossary = await getEntry('glossary', courseId);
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
