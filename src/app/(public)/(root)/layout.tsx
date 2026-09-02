import { MainNav } from "../_components/common/main-nav";
import { ModeToggle } from "../_components/common/mode-toggle";
import { SiteFooter } from "../_components/common/site-footer";
import { UserAuthMenu } from "../_components/common/user-auth-menu";
import { VisitorTracker } from "../_components/common/visitor-tracker";
import { routesConfig } from "../_config/routes";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <VisitorTracker />
      <header className="sticky top-0 z-50 w-full">
        <div className="absolute inset-0 -z-10 border-b border-border/60 bg-background/95 shadow-sm backdrop-blur supports-backdrop-filter:bg-background/80" />
        <div className="container flex h-20 items-center justify-between py-6">
          <MainNav items={routesConfig.mainNav} moreItems={routesConfig.moreNav}>
            <div className="flex items-center gap-3">
              <ModeToggle />
              <UserAuthMenu />
            </div>
          </MainNav>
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
