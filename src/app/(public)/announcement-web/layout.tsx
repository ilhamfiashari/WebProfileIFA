import { ModeToggle } from "../_components/common/mode-toggle";

// Deliberately not under the (root) group: this page must not offer the
// main site nav or the login/account menu as an escape hatch before the
// student acknowledges it. Only the light/dark toggle is kept.
export default function AnnouncementWebLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex justify-end p-4 sm:p-6">
        <ModeToggle />
      </header>
      <main className="container flex-1 pb-12">{children}</main>
    </div>
  );
}
