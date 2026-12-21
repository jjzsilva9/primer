// Shared by the site and the scripts/ checkers, so URL logic lives in one place.
// Folder and file names may carry an ordering prefix ("01-intro") which is
// stripped from URLs ("intro"). Ordering itself comes from the `order` field.

/** "01-intro" -> "intro", "02_basics.mdx" -> "basics" */
export function stripOrder(name) {
  return name.replace(/\.(mdx?|ya?ml)$/i, '').replace(/^\d+[-_]/, '');
}

/** Lesson id "course/01-mod/02-lesson" -> { course, module, lesson } (url slugs). */
export function lessonParts(id) {
  const [course, moduleDir, lessonFile] = id.split('/');
  return { course, module: stripOrder(moduleDir), lesson: stripOrder(lessonFile), moduleDir };
}

/** Module id "course/01-mod" -> { course, module } */
export function moduleParts(id) {
  const [course, moduleDir] = id.split('/');
  return { course, module: stripOrder(moduleDir), moduleDir };
}

export const routes = {
  pathways: () => '/pathways/',
  pathway: (p) => `/pathways/${p}/`,
  home: () => '/',
  course: (c) => `/courses/${c}/`,
  lesson: (c, m, l) => `/courses/${c}/${m}/${l}/`,
  projects: (c) => `/courses/${c}/projects/`,
  project: (c, p) => `/courses/${c}/projects/${p}/`,
  tests: (c) => `/courses/${c}/tests/`,
  test: (c, t) => `/courses/${c}/tests/${t}/`,
  glossary: (c) => `/courses/${c}/glossary/`,
};
