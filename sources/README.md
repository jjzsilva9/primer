# sources/

Drop textbooks, lecture notes, syllabi and other reference files here (PDF,
Markdown, text) for the `build-pathway` skill to read while planning.

- Everything in this folder except this README is **git-ignored**: these files
  are usually copyrighted, and committing or publishing them would redistribute
  them. Keep them local.
- `npm run sources:toc` prints each PDF's table of contents. The skill uses it to
  decide how to split a book into courses and modules.
- Sources only shape **what** is taught and **in what order**. All lesson text,
  examples, exercises and questions are written fresh. Sources are cited as
  further reading (with links) in `course.yaml` and the pathway file.
