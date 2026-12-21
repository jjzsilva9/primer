// Prefixes root-relative links in Markdown/MDX (e.g. "/courses/x/") with the
// configured base path, so content works unchanged on GitHub Pages subpaths.
import { visit } from 'unist-util-visit';

export default function rehypeBaseLinks({ base = '/' } = {}) {
  const prefix = base.replace(/\/$/, '');
  return (tree) => {
    if (!prefix) return;
    visit(tree, 'element', (node) => {
      for (const attr of ['href', 'src']) {
        const v = node.properties?.[attr];
        if (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith(prefix + '/')) {
          node.properties[attr] = prefix + v;
        }
      }
    });
  };
}
