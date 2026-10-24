// Single source of truth for which public nav sections can be toggled.
// The frontend's routesConfig (mainNav/moreNav) must use these same keys —
// see WebProfileIFA-FrontEnd/src/app/(public)/_config/routes.ts.
export const MENU_KEYS = [
  'about',
  'education',
  'courses',
  'calendar',
  'supervision',
  'perwalian',
  'skills',
  'projects',
  'blogs',
  'experience',
  'certifications',
  'contact',
] as const;

export type MenuKey = (typeof MENU_KEYS)[number];

export function isMenuKey(value: string): value is MenuKey {
  return (MENU_KEYS as readonly string[]).includes(value);
}
