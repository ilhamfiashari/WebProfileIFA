import { getMenuVisibility } from "@/utils/api";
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
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background shadow-sm">
        <div className="container flex h-20 items-center justify-between py-6">
          <MainNav items={mainNav} moreItems={moreNav} />
          <nav className="flex items-center gap-5">
            <UserAuthMenu />
            <ModeToggle />
          </nav>
        </div>
      </header>
      <main className="container flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
