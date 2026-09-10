// Curated subset of Shiki's bundled themes offered in the admin's "Tema
// Kode" picker. The frontend's CodeThemeCard must mirror this same list —
// see WebProfileIFA-FrontEnd/src/app/(admin)/admin-ifa/site-settings/CodeThemeCard.tsx.
export const CODE_THEMES = [
  'github-dark',
  'github-light',
  'dracula',
  'nord',
  'one-dark-pro',
  'monokai',
  'catppuccin-mocha',
  'synthwave-84',
  'tokyo-night',
  'night-owl',
] as const;

export type CodeTheme = (typeof CODE_THEMES)[number];

export const DEFAULT_CODE_THEME: CodeTheme = 'github-dark';

export function isCodeTheme(value: string): value is CodeTheme {
  return (CODE_THEMES as readonly string[]).includes(value);
}
