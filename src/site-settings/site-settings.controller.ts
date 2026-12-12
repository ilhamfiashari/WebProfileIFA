import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateAboutPageDto } from './dto/update-about-page.dto';
import { UpdateCodeThemeDto } from './dto/update-code-theme.dto';
import { UpdateAccessibilityEnabledDto } from './dto/update-accessibility-enabled.dto';
import { UpdateCommentsEnabledDto } from './dto/update-comments-enabled.dto';
import { UpdateFeaturedCoursesDto } from './dto/update-featured-courses.dto';
import { UpdateGeneralSettingsDto } from './dto/update-general-settings.dto';
import { UpdateMaintenanceSettingsDto } from './dto/update-maintenance-settings.dto';
import { UpdateMenuOrderDto } from './dto/update-menu-order.dto';
import { UpdateMenuVisibilityDto } from './dto/update-menu-visibility.dto';
import { UpdatePageThemesDto } from './dto/update-page-themes.dto';
import { UpdateSeoDefaultsDto } from './dto/update-seo-defaults.dto';
import { UpdateStaticPageSeoDto } from './dto/update-static-page-seo.dto';
import { UpdateBlogNewsletterDto } from './dto/update-blog-newsletter.dto';
import { UpdateCookieConsentDto } from './dto/update-cookie-consent.dto';
import { UpdateSocialLinksDto } from './dto/update-social-links.dto';
import { SiteSettingsService } from './site-settings.service';

@Controller('site-settings')
export class SiteSettingsController {
  constructor(private readonly service: SiteSettingsService) {}

  // Public: the marketing nav and each guarded page both read this,
  // unauthenticated, to decide what a visitor is allowed to see.
  @Get('menu-visibility')
  getMenuVisibility() {
    return this.service.getMenuVisibility();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('menu-visibility')
  updateMenuVisibility(@Body() dto: UpdateMenuVisibilityDto) {
    return this.service.setMenuVisibility(dto.key, dto.visible);
  }

  // Public: the main navigation reads the left-to-right order of its items.
  @Get('menu-order')
  getMenuOrder() {
    return this.service.getMenuOrder();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('menu-order')
  updateMenuOrder(@Body() dto: UpdateMenuOrderDto) {
    return this.service.setMenuOrder(dto.order);
  }

  // Public: the blog post renderer reads this, unauthenticated, to pick
  // which Shiki theme to highlight code blocks with.
  @Get('code-theme')
  async getCodeTheme() {
    return { theme: await this.service.getCodeTheme() };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('code-theme')
  async updateCodeTheme(@Body() dto: UpdateCodeThemeDto) {
    return { theme: await this.service.setCodeTheme(dto.theme) };
  }

  // Public: which courses the home page features, in order ([] = not chosen).
  @Get('featured-courses')
  async getFeaturedCourses() {
    return { ids: await this.service.getFeaturedCourses() };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('featured-courses')
  async updateFeaturedCourses(@Body() dto: UpdateFeaturedCoursesDto) {
    return { ids: await this.service.setFeaturedCourses(dto.ids) };
  }

  // Public: the "Template Meta Default" fallback values, read by static page
  // metadata and (when schemaEnabled) the JSON-LD injected on blog posts.
  @Get('seo-defaults')
  getSeoDefaults() {
    return this.service.getSeoDefaults();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('seo-defaults')
  updateSeoDefaults(@Body() dto: UpdateSeoDefaultsDto) {
    return this.service.setSeoDefaults(dto);
  }

  // Public: site title, tagline, and logo, read by every layout/header that
  // needs to render the site's identity instead of a hardcoded asset path.
  @Get('general')
  getGeneralSettings() {
    return this.service.getGeneralSettings();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('general')
  updateGeneralSettings(@Body() dto: UpdateGeneralSettingsDto) {
    return this.service.setGeneralSettings(dto);
  }

  // Public: the frontend's own proxy middleware reads this, unauthenticated,
  // on every request to decide whether to show the maintenance page instead
  // of the real site.
  @Get('maintenance')
  getMaintenanceSettings() {
    return this.service.getMaintenanceSettings();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('maintenance')
  updateMaintenanceSettings(@Body() dto: UpdateMaintenanceSettingsDto) {
    return this.service.setMaintenanceSettings({
      ...dto,
      endAt: dto.endAt ?? null,
    });
  }

  // Public: the blog post page reads this to decide whether to render the
  // comment form/list at all, alongside each post's own commentsEnabled.
  @Get('comments-enabled')
  async getCommentsEnabled() {
    return { enabled: await this.service.getCommentsEnabled() };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('comments-enabled')
  async updateCommentsEnabled(@Body() dto: UpdateCommentsEnabledDto) {
    return { enabled: await this.service.setCommentsEnabled(dto.enabled) };
  }

  // Public: the main site reads this to decide whether to mount the
  // accessibility menu at all.
  @Get('accessibility-enabled')
  async getAccessibilityEnabled() {
    return { enabled: await this.service.getAccessibilityEnabled() };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('accessibility-enabled')
  async updateAccessibilityEnabled(@Body() dto: UpdateAccessibilityEnabledDto) {
    return { enabled: await this.service.setAccessibilityEnabled(dto.enabled) };
  }

  // Public: which themes the home and About pages offer, and which one each
  // opens on. Always a complete, valid value (defaults when nothing is saved).
  @Get('page-themes')
  getPageThemes() {
    return this.service.getPageThemes();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('page-themes')
  updatePageThemes(@Body() dto: UpdatePageThemesDto) {
    return this.service.setPageThemes(dto);
  }

  // Public: every static page's generateMetadata() reads this to know
  // whether an admin-set override exists before falling back to pagesConfig.
  @Get('static-pages')
  getStaticPageOverrides() {
    return this.service.getStaticPageOverrides();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('static-pages/:pageKey')
  updateStaticPageOverride(
    @Param('pageKey') pageKey: string,
    @Body() dto: UpdateStaticPageSeoDto,
  ) {
    return this.service.setStaticPageOverride(
      pageKey,
      dto.title,
      dto.description,
    );
  }

  // Public: the About page's admin-edited copy (per language). The website
  // merges it over its built-in text; empty means "no overrides".
  @Get('about-page')
  getAboutPage() {
    return this.service.getAboutPage();
  }

  // Admin only: the same data including draft projects, for the editor.
  @UseGuards(JwtAuthGuard)
  @Get('about-page/admin')
  getAboutPageForAdmin() {
    return this.service.getAboutPageForAdmin();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('about-page')
  updateAboutPage(@Body() dto: UpdateAboutPageDto) {
    return this.service.setAboutPage(dto);
  }

  // Public: blog list and article pages read this to decide whether the email
  // subscription widget should be shown and accept signups.
  @Get('blog-newsletter')
  getBlogNewsletterSettings() {
    return this.service.getBlogNewsletterSettings();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('blog-newsletter')
  updateBlogNewsletterSettings(@Body() dto: UpdateBlogNewsletterDto) {
    return this.service.setBlogNewsletterSettings(dto);
  }

  // Public: the public site layout reads this to decide whether to display the
  // floating cookie consent popup and where its legal links point.
  @Get('cookie-consent')
  getCookieConsentSettings() {
    return this.service.getCookieConsentSettings();
  }

  @UseGuards(JwtAuthGuard)
  @Patch('cookie-consent')
  updateCookieConsentSettings(@Body() dto: UpdateCookieConsentDto) {
    return this.service.setCookieConsentSettings(dto);
  }

  // Public: footer, contact, and JSON-LD read configured social links.
  @Get('social-links')
  async getSocialLinks() {
    return { links: await this.service.getSocialLinks() };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('social-links')
  async updateSocialLinks(@Body() dto: UpdateSocialLinksDto) {
    return { links: await this.service.setSocialLinks(dto) };
  }
}
