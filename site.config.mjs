// Site-wide settings. Edit these when you fork Primer for your own course site.
export default {
  /** Shown in the header, page titles and the home page. */
  name: 'Primer',
  tagline: 'Courses generated with Claude Code from sources you choose. Exercises run in the browser.',
  /** Default base path (GitHub Pages serves project sites at /<repo-name>/).
   *  The deploy workflow overrides this automatically via BASE_PATH. */
  basePath: '/primer',
  /** Absolute origin, used for canonical URLs. Overridden by SITE_URL. */
  siteUrl: 'https://jjzsilva9.github.io',
  /** Link shown in the footer. */
  repoUrl: 'https://github.com/jjzsilva9/primer',
  /** Pyodide build loaded at runtime by <Exercise>. */
  pyodideIndexUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/',
  /** Seconds an exercise run may take before the Python worker is restarted. */
  exerciseTimeoutSeconds: 20,
};
