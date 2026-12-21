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
