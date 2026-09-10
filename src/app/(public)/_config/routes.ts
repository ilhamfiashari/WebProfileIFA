// `key` must match the backend's MENU_KEYS (site-settings/menu-keys.ts) —
// it's what admin's menu-visibility toggle and each guarded page key off of.
export const routesConfig = {
  mainNav: [
    {
      title: "Education",
      href: "/education",
      key: "education",
    },
    {
      title: "Course",
      href: "/courses",
      key: "courses",
    },
    {
      title: "Calendar",
      href: "/calendar",
      key: "calendar",
    },
    {
      title: "Supervision Monitoring",
      href: "/dashboard-mahasiswa",
      key: "supervision",
    },
    {
      title: "Interest",
      href: "/skills",
      key: "skills",
    },
    {
      title: "Projects",
      href: "/projects",
      key: "projects",
    },
    {
      title: "Blogs",
      href: "/blogs",
      key: "blogs",
    },
    {
      title: "Contact",
      href: "/contact",
      key: "contact",
    },
  ],
  moreNav: [
    {
      title: "Experience",
      href: "/experience",
      key: "experience",
    },
    {
      title: "Certifications",
      href: "/certifications",
      key: "certifications",
    },
  ],
};

/** A key is visible unless the settings map explicitly says otherwise — so
 * a failed/empty fetch (see getMenuVisibility) never hides everything. */
export function isMenuVisible(visibility: Record<string, boolean>, key: string): boolean {
  return visibility[key] !== false;
}
