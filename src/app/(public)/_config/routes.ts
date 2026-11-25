import { msg } from "@/i18n/translate";
// `key` must match the backend's MENU_KEYS (site-settings/menu-keys.ts) —
// it's what admin's menu-visibility toggle and each guarded page key off of.
export const routesConfig = {
  mainNav: [
    { title: msg("About me"), href: "/about", key: "about" },
    {
      title: msg("Education"),
      href: "/education",
      key: "education",
    },
    {
      title: msg("Course"),
      href: "/courses",
      key: "courses",
    },
    {
      title: msg("Calendar"),
      href: "/calendar",
      key: "calendar",
    },
    {
      title: msg("Supervision Monitoring"),
      href: "/dashboard-mahasiswa",
      key: "supervision",
    },
    {
      title: msg("Perwalian"),
      href: "/perwalian-mhs-ifa",
      key: "perwalian",
    },
    {
      title: msg("Portal Research"),
      href: "https://research.ilhamfirmanashari.my.id/",
      key: "research",
      external: true,
    },
    {
      title: msg("Virtual Lab"),
      href: "https://lab.ilhamfirmanashari.my.id/",
      key: "virtual-lab",
      external: true,
    },
    {
      title: msg("Interest"),
      href: "/skills",
      key: "skills",
    },
    {
      title: msg("Projects"),
      href: "/projects",
      key: "projects",
    },
    {
      title: msg("Blogs"),
      href: "/blogs",
      key: "blogs",
    },
    {
      title: msg("Contact"),
      href: "/contact",
      key: "contact",
    },
  ],
  moreNav: [
    {
      title: msg("Experience"),
      href: "/experience",
      key: "experience",
    },
    {
      title: msg("Certifications"),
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

/** The main nav items in the admin's saved left-to-right order. Items the saved
 * order doesn't name (or a failed fetch) keep their position in routesConfig. */
export function orderMainNav<T extends { key: string }>(items: T[], order: string[]): T[] {
  const rank = (key: string) => {
    const index = order.indexOf(key);
    return index === -1 ? order.length + items.findIndex((item) => item.key === key) : index;
  };
  return [...items].sort((a, b) => rank(a.key) - rank(b.key));
}
