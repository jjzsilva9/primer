// Small Markdown + KaTeX renderer for strings that live in YAML or component
// props (quiz questions, exercise prompts, test questions, glossary entries).
// Runs at build time only; the browser receives HTML.
import { marked } from 'marked';
import katex from 'katex';

function renderMath(src: string, display: boolean): string {
  return katex.renderToString(src, { displayMode: display, throwOnError: true, output: 'html' });
}

function protect(text: string) {
  const store: string[] = [];
  const put = (html: string) => `\u0000${store.push(html) - 1}\u0000`;
  // Keep code untouched by the math pass.
  let out = text.replace(/```[\s\S]*?```|`[^`\n]+`/g, (m) => {
    const md = m;
    return `\u0001${store.push(md) - 1}\u0001`;
  });
  out = out
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => put(renderMath(m.trim(), true)))
    .replace(/(^|[^\\$])\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g, (_, pre, m) => pre + put(renderMath(m, false)))
    .replace(/\\\$/g, '$');
  out = out.replace(/\u0001(\d+)\u0001/g, (_, i) => store[Number(i)]);
  return { out, store };
}

function restore(html: string, store: string[]) {
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => store[Number(i)]);
}

/** Block-level Markdown (paragraphs, lists, code) with $math$ and $$math$$. */
export function md(text: string | undefined | null): string {
  if (!text) return '';
  const { out, store } = protect(String(text));
  return restore(marked.parse(out, { async: false }) as string, store);
}

/** Inline Markdown (no wrapping <p>) with $math$. */
export function mdInline(text: string | undefined | null): string {
  if (!text) return '';
  const { out, store } = protect(String(text));
  return restore(marked.parseInline(out, { async: false }) as string, store);
}
