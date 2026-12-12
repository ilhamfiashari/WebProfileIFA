"use client";

// The admin panel used to keep its own separate theme preference here
// (own React context, own "admin-theme" localStorage key) — a choice made
// on the public site never showed up here and vice versa. Both areas apply
// a theme the same way (a theme-name class on <html>, read by an identical
// `@custom-variant dark` rule in both public.css and admin.css), so this is
// now a thin re-export of the single, app-wide provider: one preference
// that follows a visitor between the public site, the student/perwalian
// dashboards, and the admin panel. See theme-provider.tsx for the
// implementation, including the one-time migration off the old key.
export {
  ThemeProvider,
  useTheme,
  PUBLIC_THEMES as ADMIN_THEMES,
  type PublicTheme as AdminTheme,
} from "@/app/(public)/_components/common/theme-provider";
