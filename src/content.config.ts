// Content collections. Every file under src/content/courses/ is validated
// against these zod schemas at build time (and by `npm run check:content`),
// so malformed content fails loudly with the file path and field name.
//
// Pathways and the concept ledger:
//   src/content/concepts.yaml                  registry of concept ids (shared by all courses)
//   src/content/pathways/<pathway>.yaml        ordered sequence of courses
//
// Layout of one course:
//   src/content/courses/<course>/course.yaml
//   src/content/courses/<course>/glossary.yaml            (optional)
//   src/content/courses/<course>/modules/<NN-module>/module.yaml
//   src/content/courses/<course>/modules/<NN-module>/<NN-lesson>.mdx
//   src/content/courses/<course>/exercises/<exercise-id>.yaml
//   src/content/courses/<course>/projects/<NN-project>.mdx
//   src/content/courses/<course>/tests/<test-id>.yaml
import { defineCollection, z } from 'astro:content';
import { glob, file } from 'astro/loaders';

const ROOT = './src/content/courses';
const noExt = (p: string) => p.replace(/\.(mdx?|ya?ml)$/i, '');

const source = z.object({
  title: z.string(),
  author: z.string().optional(),
  url: z.string().url().optional(),
  kind: z.enum(['textbook', 'course', 'lecture-notes', 'paper', 'article', 'video', 'website', 'other']).default('other'),
  note: z.string().optional(),
});

const kebab = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a kebab-case id');
/** Concept-ledger fields shared by courses, modules and lessons. Ids refer to src/content/concepts.yaml. */
const ledger = {
  /** Concepts this unit introduces. Each concept is taught by exactly one course per pathway. */
  teaches: z.array(kebab).default([]),
  /** Concepts the learner must already know (taught by an earlier course or pathway entry knowledge). */
  assumes: z.array(kebab).default([]),
};

const concepts = defineCollection({
  loader: file('src/content/concepts.yaml'),
  schema: z.object({
    name: z.string(),
    description: z.string(),
  }),
});

const pathways = defineCollection({
  loader: glob({ base: './src/content/pathways', pattern: '*.yaml', generateId: ({ entry }) => noExt(entry) }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    level: z.enum(['beginner', 'intermediate', 'advanced']),
    /** What the learner will be able to do at the end. */
    goal: z.string(),
    depth: z.enum(['overview', 'solid', 'comprehensive']).default('solid'),
    estimated_hours: z.number().positive().optional(),
    accent: z.string().optional(),
    order: z.number().int().default(100),
    draft: z.boolean().default(false),
    /** Concepts the learner is expected to know before step 1. */
    entry_assumes: z.array(kebab).default([]),
    /** Pathways to finish first. Their courses count as already taken, so this one lists only what comes after. */
    builds_on: z.array(kebab).default([]),
    steps: z
      .array(
        z.object({
          course: kebab,
          /** One line: why this course comes at this point in the pathway. */
          why: z.string(),
          /** Optional strand id (see `strands`), e.g. maths / code / interviews. Drawn as a line on the Metro theme. */
          strand: kebab.optional(),
        }),
      )
      .min(1),
    /** Optional: suggested repo name for learners' project solutions, e.g. "quant-portfolio". */
    portfolio_repo_hint: z.string().optional(),
    /** Optional parallel strands of the pathway (e.g. maths, code, interviews). */
    strands: z
      .array(z.object({ id: kebab, name: z.string(), color: z.string().optional() }))
      .default([]),
    sources: z.array(source).default([]),
  }),
});

const courses = defineCollection({
  loader: glob({ base: ROOT, pattern: '*/course.yaml', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    description: z.string(),
    level: z.enum(['beginner', 'intermediate', 'advanced']),
    estimated_hours: z.number().positive().optional(),
    tags: z.array(z.string()).default([]),
    /** Optional accent colour for the course card / header (CSS colour). */
    accent: z.string().optional(),
    order: z.number().int().default(100),
    draft: z.boolean().default(false),
    /** Books, courses and links the course is based on — cited as further reading. */
    sources: z.array(source).default([]),
    /** Course slugs that should be completed first (shown as "Before this course"). */
    prerequisites: z.array(kebab).default([]),
    /** Free-text background knowledge that isn't covered by any course (e.g. "basic Python"). */
    background: z.array(z.string()).default([]),
    ...ledger,
    /** Concepts taught by an earlier course that this course deliberately revisits (spaced review). */
    revisits: z.array(kebab).default([]),
  }),
});

const modules = defineCollection({
  loader: glob({ base: ROOT, pattern: '*/modules/*/module.yaml', generateId: ({ entry }) => entry.split('/').slice(0, 3).filter((_, i) => i !== 1).join('/') }),
  schema: z.object({
    title: z.string(),
    order: z.number().int(),
    description: z.string().optional(),
    ...ledger,
  }),
});

const lessons = defineCollection({
  loader: glob({
    base: ROOT,
    pattern: '*/modules/*/*.mdx',
    generateId: ({ entry }) => {
      const [course, , mod, file] = entry.split('/');
      return `${course}/${mod}/${noExt(file)}`;
    },
  }),
  schema: z.object({
    title: z.string(),
    order: z.number().int(),
    minutes: z.number().int().positive(),
    summary: z.string().optional(),
    objectives: z.array(z.string()).min(1, 'List at least one learning objective'),
    ...ledger,
    draft: z.boolean().default(false),
  }),
});

const exercises = defineCollection({
  loader: glob({ base: ROOT, pattern: '*/exercises/*.yaml', generateId: ({ entry }) => noExt(entry.split('/').pop()!) }),
  schema: z.object({
    title: z.string(),
    /** Markdown + $maths$. What the learner must do. */
    prompt: z.string(),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('easy'),
    /** Extra packages to install with micropip (imports such as numpy, pandas,
     *  scipy are detected and loaded automatically). */
    packages: z.array(z.string()).default([]),
    starter: z.string(),
    solution: z.string(),
    tests: z
      .array(
        z.object({
          name: z.string(),
          /** Python run after the learner's code, in the same namespace. Fails on any exception. */
          code: z.string(),
          hidden: z.boolean().default(false),
        }),
      )
      .min(1),
    hints: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ base: ROOT, pattern: '*/projects/*.mdx', generateId: ({ entry }) => { const p = entry.split('/'); return `${p[0]}/${noExt(p[2])}`; } }),
  schema: z.object({
    title: z.string(),
    order: z.number().int(),
    summary: z.string(),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
    minutes: z.number().int().positive(),
    skills: z.array(z.string()).default([]),
  }),
});

const mcq = z.object({
  type: z.literal('mcq'),
  prompt: z.string(),
  options: z.array(z.string()).min(2),
  /** Index (0-based) of the correct option, or a list of indices for multi-answer. */
  answer: z.union([z.number().int().nonnegative(), z.array(z.number().int().nonnegative()).min(1)]),
  explanation: z.string().optional(),
  points: z.number().positive().default(1),
});

const numeric = z.object({
  type: z.literal('numeric'),
  prompt: z.string(),
  answer: z.number(),
  /** Absolute tolerance. Default 1e-9 (i.e. exact). */
  tolerance: z.number().nonnegative().optional(),
  /** Relative tolerance in percent, e.g. 1 means within 1%. */
  tolerance_pct: z.number().nonnegative().optional(),
  unit: z.string().optional(),
  /** How to show the correct answer in the review, e.g. "1/6" (defaults to `answer`). */
  display_answer: z.string().optional(),
  explanation: z.string().optional(),
  points: z.number().positive().default(1),
});

const tests = defineCollection({
  loader: glob({ base: ROOT, pattern: '*/tests/*.yaml', generateId: ({ entry }) => { const p = entry.split('/'); return `${p[0]}/${noExt(p[2])}`; } }),
  schema: z
    .object({
      title: z.string(),
      description: z.string().optional(),
      order: z.number().int().default(1),
      duration_minutes: z.number().positive(),
      pass_mark: z.number().min(0).max(100).default(70),
      shuffle: z.boolean().default(false),
      questions: z.array(z.discriminatedUnion('type', [mcq, numeric])).min(1),
    })
    .superRefine((t, ctx) => {
      t.questions.forEach((q, i) => {
        if (q.type === 'mcq') {
          const ans = Array.isArray(q.answer) ? q.answer : [q.answer];
          if (ans.some((a) => a >= q.options.length))
            ctx.addIssue({ code: 'custom', path: ['questions', i, 'answer'], message: `answer index out of range (question has ${q.options.length} options)` });
        }
      });
    }),
});

const glossary = defineCollection({
  loader: glob({ base: ROOT, pattern: '*/glossary.yaml', generateId: ({ entry }) => entry.split('/')[0] }),
  schema: z.object({
    terms: z
      .array(
        z.object({
          term: z.string(),
          definition: z.string(),
          see_also: z.array(z.string()).default([]),
        }),
      )
      .min(1),
  }),
});

export const collections = { concepts, pathways, courses, modules, lessons, exercises, projects, tests, glossary };
