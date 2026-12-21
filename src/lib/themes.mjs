// Theme registry. Each theme = a CSS file in src/styles/themes/<id>.css (tokens
// for light + dark, component overrides) + a pathway view in
// src/components/pathway/Pathway<Name>.astro. See CLAUDE.md "Adding a theme".
export const THEMES = [
  { id: 'textbook', name: 'Textbook', note: 'Serif pages, margin notes', light: ['#FBFAF7', '#1B1B1B', '#8C2F1B'], dark: ['#161412', '#ECE7DE', '#E0866D'], font: "'Newsreader Variable', Georgia, serif" },
  { id: 'terminal', name: 'Terminal', note: 'Monospace, dark-first', light: ['#F6F5F1', '#17181B', '#A8650A'], dark: ['#0D0E10', '#E8E6E1', '#F2B84B'], font: "'JetBrains Mono Variable', monospace" },
  { id: 'metro', name: 'Metro', note: 'Swiss grid, route map', light: ['#FFFFFF', '#111111', '#D7392B'], dark: ['#0F0F10', '#F2F2F2', '#FF5A47'], font: "'Space Grotesk Variable', sans-serif" },
  { id: 'trail', name: 'Trail', note: 'Rounded, playful, streaks', light: ['#F3F5FA', '#1D2235', '#4B3FE0'], dark: ['#141726', '#E9EBF5', '#8F86FF'], font: "'Fredoka Variable', sans-serif" },
  { id: 'notebook', name: 'Notebook', note: 'Cells on grid paper', light: ['#FCFCFA', '#22262E', '#2D6CDF'], dark: ['#15181D', '#DCE1E8', '#6EA2FF'], font: "'Source Serif 4 Variable', serif" },
  { id: 'brutalist', name: 'Brutalist', note: 'Thick borders, loud colour', light: ['#FFFFFF', '#000000', '#FF90E8'], dark: ['#111111', '#FFFFFF', '#FFC900'], font: "'Archivo Variable', sans-serif" },
];
export const DEFAULT_THEME = 'textbook';
export const DEFAULT_MODE = 'system';
