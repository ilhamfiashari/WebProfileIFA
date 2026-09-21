import { getMenuVisibility } from "@/utils/api";
import { LocaleSwitcher } from "../_components/common/locale-switcher";
import { MainNav } from "../_components/common/main-nav";
import { ModeToggle } from "../_components/common/mode-toggle";
import { SiteFooter } from "../_components/common/site-footer";
import { UserAuthMenu } from "../_components/common/user-auth-menu";
import { VisitorTracker } from "../_components/common/visitor-tracker";
import { isMenuVisible, routesConfig } from "../_config/routes";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const visibility = await getMenuVisibility();
  const mainNav = routesConfig.mainNav.filter((item) => isMenuVisible(visibility, item.key));
  const moreNav = routesConfig.moreNav.filter((item) => isMenuVisible(visibility, item.key));

  return (
    <div className="flex min-h-screen flex-col">
      <VisitorTracker />
      {/* The ::before strip covers the gap above a sticky header on iOS Safari,
          where the page still paints behind the status bar — without it, article
          text scrolls through that strip and the header looks like it wobbles. */}
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background shadow-sm before:absolute before:inset-x-0 before:bottom-full before:h-24 before:bg-background before:content-['']">
        <div className="container flex h-20 items-center justify-between py-6">
          <MainNav items={mainNav} moreItems={moreNav} />
          <nav className="flex items-center gap-5">
            <UserAuthMenu />
            <LocaleSwitcher />
            <ModeToggle />
          </nav>
        </div>
      </header>
      <main className="container flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
