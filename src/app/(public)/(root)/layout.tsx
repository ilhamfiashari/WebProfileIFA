import {
  getAccessibilityEnabledSetting,
  getCookieConsentSettings,
  getMenuOrder,
  getMenuVisibility,
  getSocialLinks,
} from "@/utils/api";
import { AccessibilityMenu } from "../_components/accessibility/accessibility-menu";
import { AccessibilityRestore } from "../_components/accessibility/accessibility-restore";
import { dyslexiaFont } from "../_components/accessibility/dyslexia-font";
import { CookieConsentPopup } from "../_components/common/cookie-consent-popup";
import { LocaleSwitcher } from "../_components/common/locale-switcher";
import { MainNav } from "../_components/common/main-nav";
import { ModeToggle } from "../_components/common/mode-toggle";
import { SiteFooter } from "../_components/common/site-footer";
import { UserAuthMenu } from "../_components/common/user-auth-menu";
import { VisitorTracker } from "../_components/common/visitor-tracker";
import { isMenuVisible, orderMainNav, routesConfig } from "../_config/routes";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const [visibility, accessibilityEnabled, menuOrder, cookieConsent, socialLinks] = await Promise.all([
    getMenuVisibility(),
    getAccessibilityEnabledSetting(),
    getMenuOrder(),
    getCookieConsentSettings(),
    getSocialLinks(),
  ]);
  const mainNav = orderMainNav(
    routesConfig.mainNav.filter((item) => isMenuVisible(visibility, item.key)),
    menuOrder,
  );
  const moreNav = routesConfig.moreNav.filter((item) => isMenuVisible(visibility, item.key));

  return (
    <div className={`flex min-h-screen flex-col ${dyslexiaFont.variable}`}>
      <VisitorTracker requireConsent={cookieConsent.enabled} />
      {/* The ::before strip covers the gap above a sticky header on iOS Safari,
          where the page still paints behind the status bar — without it, article
          text scrolls through that strip and the header looks like it wobbles. */}
      <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background shadow-sm before:absolute before:inset-x-0 before:bottom-full before:h-24 before:bg-background before:content-['']">
        {/* Not .container here: its flat 2rem side padding is fine once
            there's room to spare, but on a phone it just pushes the
            hamburger inward from the edge for no reason. Same centering/
            max-width, tighter padding that only grows on bigger screens. */}
        <div className="mx-auto flex h-20 w-full max-w-350 items-center justify-between px-4 py-6 sm:px-6 lg:px-8">
          <MainNav items={mainNav} moreItems={moreNav} />
          <nav className="flex items-center gap-5">
            <UserAuthMenu />
            <LocaleSwitcher />
            <ModeToggle />
          </nav>
        </div>
      </header>
      <main className="container flex-1">{children}</main>
      <SiteFooter
        showCookieSettings={cookieConsent.enabled}
        privacyUrl={cookieConsent.privacyUrl}
        impressumUrl={cookieConsent.impressumUrl}
        socialLinks={socialLinks}
      />
      <CookieConsentPopup settings={cookieConsent} />
      {accessibilityEnabled && (
        <>
          <AccessibilityRestore />
          <AccessibilityMenu />
        </>
      )}
    </div>
  );
}
