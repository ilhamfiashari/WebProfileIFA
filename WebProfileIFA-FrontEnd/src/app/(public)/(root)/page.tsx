import type { Metadata } from "next";
import Link from "next/link";

import { getT } from "@/i18n/server";
import { listAllThesisStudents } from "@/lib/adminApi";
import { getAdminToken, getAdminUser } from "@/lib/adminAuth";
import { getPublicCalendarEvents } from "@/lib/google-calendar";
import { getCurrentUser } from "@/lib/userSession";
import {
  getCertifications,
  getCourses,
  getEducation,
  getExperiences,
  getMenuOrder,
  getSocialLinks,
  getFeaturedCourseIds,
  getMenuVisibility,
  getMyThesisProfile,
  getPageThemes,
  getScheduleEvents,
  getWorkProjects,
} from "@/utils/api";
import BlogCard from "../_components/blogs/blog-card";
import MonthlyCalendar from "../_components/calendar/monthly-calendar";
import { AnimatedSection } from "../_components/common/animated-section";
import { AnimatedText } from "../_components/common/animated-text";
import { Icons } from "../_components/common/icons";
import CourseCard from "../_components/courses/course-card";
import { getResearchInterests } from "./skills/profile-interests";
import SkillsCard from "../_components/skills/skills-card";
import { Button } from "../_components/ui/button";
import { pagesConfig } from "../_config/pages";
import { isMenuVisible, orderMainNav, routesConfig } from "../_config/routes";
import { siteConfig } from "../_config/site";
import { getAllBlogsMeta } from "../_lib/blogs";
import { getStaticPageMetadata } from "../_lib/static-page-metadata";
import { CyberLandingHero } from "./CyberLandingHero";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getStaticPageMetadata("home");
  return {
    ...seo,
    alternates: {
      canonical: siteConfig.url,
    },
  };
}

async function SectionHeading({ title, description }: { title: string; description: string }) {
  const { t } = await getT();
  return (
    <div className="mx-auto flex max-w-232 flex-col items-center space-y-4 text-center">
      <AnimatedText as="h2" className="font-heading text-3xl leading-[1.1] sm:text-3xl md:text-6xl">
        {t(title)}
      </AnimatedText>
      <AnimatedText
        as="p"
        delay={0.2}
        className="max-w-[85%] leading-normal text-muted-foreground sm:text-lg sm:leading-7"
      >
        {t(description)}
      </AnimatedText>
    </div>
  );
}

async function ViewAllButton({ href }: { href: string }) {
  const { t } = await getT();
  return (
    <AnimatedText delay={0.4} className="flex justify-center">
      <Link href={href}>
        <Button variant="outline" className="rounded-xl">
          <Icons.chevronDown className="mr-2 h-4 w-4" /> {t("View All")}
        </Button>
      </Link>
    </AnimatedText>
  );
}

function currentJakartaMonth() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return { year: value("year"), month: value("month") };
}

export default async function IndexPage() {
  const { t, locale } = await getT();
  const calendarMonth = currentJakartaMonth();
  const [
    allBlogs,
    education,
    experiences,
    menuOrder,
    socialLinks,
    interests,
    courses,
    certifications,
    projects,
    calendar,
    scheduleResult,
    adminUser,
    adminToken,
    currentUser,
    visibility,
    pageThemes,
  ] = await Promise.all([
    getAllBlogsMeta(),
    getEducation(),
    getExperiences(),
    getMenuOrder(),
    getSocialLinks(),
    getResearchInterests(locale === "en"),
    getCourses(),
    getCertifications(),
    getWorkProjects(),
    getPublicCalendarEvents(calendarMonth.year, calendarMonth.month),
    getScheduleEvents(calendarMonth.year, calendarMonth.month),
    getAdminUser(),
    getAdminToken(),
    getCurrentUser(),
    getMenuVisibility(),
    getPageThemes(),
  ]);
  const featuredBlogs = allBlogs.slice(0, 3);
  const thesisStudents = adminUser && adminToken ? await listAllThesisStudents(adminToken) : [];
  const isThesisStudent =
    !adminUser && currentUser?.email
      ? (await getMyThesisProfile(currentUser.email)).profile !== null
      : false;
  const calendarEvents = [...calendar.events, ...scheduleResult.events].sort((a, b) =>
    a.start.localeCompare(b.start),
  );
  const featuredSkills = interests.slice(0, 6);
  // The admin's own picks (Site Settings) win; without any, fall back to the
  // built-in favourites.
  const chosenIds = await getFeaturedCourseIds();
  const chosen = chosenIds
    .map((id) => courses.find((course) => course.id === id))
    .filter((course): course is (typeof courses)[number] => Boolean(course));
  const featuredCourseOrder = ["keamanan dalam perangkat lunak", "kriptografi", "keamanan siber"];
  const featuredCoursePriority = new Map(
    featuredCourseOrder.map((courseName, index) => [courseName, index]),
  );
  const featuredCourses =
    chosen.length > 0
      ? chosen.slice(0, 3)
      : courses
          .slice()
          .sort(
            (a, b) =>
              (featuredCoursePriority.get(a.name.trim().toLocaleLowerCase("id-ID")) ??
                Number.MAX_VALUE) -
              (featuredCoursePriority.get(b.name.trim().toLocaleLowerCase("id-ID")) ??
                Number.MAX_VALUE),
          )
          .slice(0, 3);

  const en = locale === "en";
  const sample = (names: string[]) => ({
    count: names.length,
    summary: names.slice(0, 2).join(" · ") || (en ? "No entries to display" : "Belum ada data untuk ditampilkan"),
  });
  const month = new Intl.DateTimeFormat(en ? "en-US" : "id-ID", {
    month: "long", year: "numeric", timeZone: "Asia/Jakarta",
  }).format(new Date());
  // Only pass the public menu entries and their short previews to the desk.
  const summaries: Record<string, { summary: string; count?: number }> = {
    about: { summary: siteConfig.authorName + " · ITERA" },
    education: sample(education.map(item => item.institution)),
    courses: sample(courses.map(item => item.name)),
    calendar: { count: calendarEvents.length, summary: month + (calendarEvents.length ? " · " + calendarEvents[0].title : "") },
    supervision: { summary: en ? "Thesis supervision portal" : "Portal pemantauan bimbingan tugas akhir" },
    perwalian: { summary: en ? "Academic advising portal" : "Portal perwalian akademik" },
    research: { summary: "research.ilhamfirmanashari.my.id" },
    "virtual-lab": { summary: "lab.ilhamfirmanashari.my.id" },
    skills: sample(interests.map(item => item.name)),
    projects: sample(projects.map(item => item.metadata.title)),
    blogs: sample(allBlogs.map(item => item.title)),
    contact: sample(socialLinks.filter(item => item.enabled && item.url).map(item => item.label)),
    experience: sample(experiences.map(item => item.position + " · " + item.company)),
    certifications: sample(certifications.map(item => item.name)),
  };
  const contents = [...orderMainNav(routesConfig.mainNav, menuOrder), ...routesConfig.moreNav]
    .filter(item => isMenuVisible(visibility, item.key))
    .map(item => ({ ...item, title: t(item.title), ...summaries[item.key] }));

  return (
    <div className="w-full">
      <CyberLandingHero
        locale={locale}
        themes={pageThemes.home as { enabled: ("classic" | "window")[]; default: "classic" | "window" }}
        homeSummary={{
          contents,
          articles: allBlogs.length,
          courses: courses.length,
          projects: projects.length,
          certifications: certifications.length,
          skills: interests.length,
          events: calendarEvents.length,
          latestArticle: allBlogs[0]
            ? { title: allBlogs[0].title, slug: allBlogs[0].slug }
            : null,
        }}
        visible={{
          about: isMenuVisible(visibility, "about"),
          education: isMenuVisible(visibility, "education"),
          courses: isMenuVisible(visibility, "courses"),
          calendar: isMenuVisible(visibility, "calendar"),
          skills: isMenuVisible(visibility, "skills"),
          projects: isMenuVisible(visibility, "projects"),
          blogs: isMenuVisible(visibility, "blogs"),
          contact: isMenuVisible(visibility, "contact"),
          experience: isMenuVisible(visibility, "experience"),
          certifications: isMenuVisible(visibility, "certifications"),
        }}
      />

      {/* 1. Education */}
      {isMenuVisible(visibility, "education") && (
        <AnimatedSection
          direction="up"
          className="container space-y-6 py-10 mt-6 mb-14"
          id="education"
        >
          <SectionHeading
            title={pagesConfig.education.title}
            description={pagesConfig.education.description}
          />
          <div className="mx-auto max-w-2xl space-y-4">
            {education.map((item, index) => (
              <AnimatedSection key={item.id} delay={0.1 * (index + 1)} direction="up">
                <div className="flex items-start gap-4 p-4 sm:p-6 bg-background border border-border rounded-lg">
                  <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-primary/10 text-primary">
                    <Icons.education className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base sm:text-lg font-bold text-foreground">
                      {item.institution}
                    </h3>
                    <p className="text-sm font-medium text-muted-foreground">
                      {item.degree} — {item.field}
                    </p>
                    <p className="text-sm text-muted-foreground">{item.location}</p>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>
          <ViewAllButton href="/education" />
        </AnimatedSection>
      )}

      {/* 2. Course */}
      {isMenuVisible(visibility, "courses") && (
        <AnimatedSection
          direction="up"
          className="container space-y-6 bg-muted py-10 my-14"
          id="courses"
        >
          <SectionHeading
            title={pagesConfig.courses.title}
            description={pagesConfig.courses.description}
          />
          {featuredCourses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Icons.course className="h-8 w-8 mb-3 text-muted-foreground" />
              <p className="text-muted-foreground text-sm">{t("Course list coming soon.")}</p>
            </div>
          ) : (
            <div className="mx-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCourses.map((course, index) => (
                <AnimatedSection key={course.id} delay={0.1 * (index + 1)} direction="up">
                  <CourseCard course={course} />
                </AnimatedSection>
              ))}
            </div>
          )}
          <ViewAllButton href="/courses" />
        </AnimatedSection>
      )}

      {/* 3. Calendar */}
      {isMenuVisible(visibility, "calendar") && (
        <AnimatedSection direction="up" className="container space-y-6 py-10 my-14" id="calendar">
          <SectionHeading
            title={pagesConfig.calendar.title}
            description={pagesConfig.calendar.description}
          />
          <MonthlyCalendar
            year={calendarMonth.year}
            month={calendarMonth.month}
            events={calendarEvents}
            currentMonthKey={`${calendarMonth.year}-${String(calendarMonth.month).padStart(2, "0")}`}
            connected={calendar.status === "ready"}
            isAdmin={Boolean(adminUser)}
            thesisStudents={thesisStudents}
            currentUserEmail={currentUser?.email ?? null}
            isThesisStudent={isThesisStudent}
          />
          <AnimatedText delay={0.4} className="flex justify-center">
            <Link href="/calendar">
              <Button variant="outline" className="rounded-xl">
                <Icons.calendar className="mr-2 h-4 w-4" /> {t("View Calendar")}
              </Button>
            </Link>
          </AnimatedText>
        </AnimatedSection>
      )}

      {/* 4. Skills */}
      {isMenuVisible(visibility, "skills") && (
        <AnimatedSection
          direction="up"
          className="container space-y-6 bg-muted py-10 my-14"
          id="skills"
        >
          <SectionHeading
            title={pagesConfig.skills.title}
            description={pagesConfig.skills.description}
          />
          <SkillsCard skills={featuredSkills} />
          <ViewAllButton href="/skills" />
        </AnimatedSection>
      )}

      {/* 5. Projects */}
      {isMenuVisible(visibility, "projects") && (
        <AnimatedSection direction="up" className="container space-y-6 py-10 my-14" id="projects">
          <SectionHeading
            title={pagesConfig.projects.title}
            description={pagesConfig.projects.description}
          />
          <AnimatedSection delay={0.2} direction="up">
            <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-border bg-background px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icons.work className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-bold text-foreground">{t("Coming Soon")}</h3>
              <p className="text-muted-foreground">
                {t("Project details are being prepared and will be available soon.")}
              </p>
            </div>
          </AnimatedSection>
        </AnimatedSection>
      )}

      {/* 6. Blogs */}
      {isMenuVisible(visibility, "blogs") && (
        <AnimatedSection
          direction="up"
          className="container space-y-6 bg-muted py-10 my-14"
          id="blogs"
        >
          <SectionHeading
            title={pagesConfig.blogs.title}
            description={pagesConfig.blogs.description}
          />
          {featuredBlogs.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full items-stretch">
              {featuredBlogs.map((blog, index) => (
                <AnimatedSection
                  key={blog.slug}
                  delay={0.1 * (index + 1)}
                  direction="up"
                  className="h-full w-full min-w-0"
                >
                  <BlogCard blog={blog} />
                </AnimatedSection>
              ))}
            </div>
          )}
          <ViewAllButton href="/blogs" />
        </AnimatedSection>
      )}

      {/* 7. Experience */}
      {isMenuVisible(visibility, "experience") && (
        <AnimatedSection direction="up" className="container space-y-6 py-10 my-14" id="experience">
          <SectionHeading
            title={pagesConfig.experience.title}
            description={pagesConfig.experience.description}
          />
          <AnimatedSection delay={0.2} direction="up">
            <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-border bg-background px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icons.work className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-bold text-foreground">{t("Coming Soon")}</h3>
              <p className="text-muted-foreground">
                {t("Experience details are being prepared and will be available soon.")}
              </p>
            </div>
          </AnimatedSection>
        </AnimatedSection>
      )}

      {/* 8. Certifications */}
      {isMenuVisible(visibility, "certifications") && (
        <AnimatedSection
          direction="up"
          className="container space-y-6 bg-muted py-10 my-14"
          id="certifications"
        >
          <SectionHeading
            title={pagesConfig.certifications.title}
            description={pagesConfig.certifications.description}
          />
          {certifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-center">
              <Icons.certificate className="h-8 w-8 mb-3 text-muted-foreground" />
              <p className="text-muted-foreground text-sm">{t("Certifications coming soon.")}</p>
            </div>
          ) : (
            <div className="mx-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {certifications.slice(0, 3).map((cert, index) => (
                <AnimatedSection key={cert.id} delay={0.1 * (index + 1)} direction="up">
                  <div className="p-6 h-full bg-background border border-border rounded-lg flex flex-col gap-2">
                    <Icons.certificate className="h-6 w-6 text-primary" />
                    <h3 className="font-bold text-foreground">{cert.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {cert.issuer} · {cert.issueDate}
                    </p>
                  </div>
                </AnimatedSection>
              ))}
            </div>
          )}
          <ViewAllButton href="/certifications" />
        </AnimatedSection>
      )}

      {/* 9. Contact */}
      {isMenuVisible(visibility, "contact") && (
        <AnimatedSection
          direction="up"
          className="container space-y-6 py-14 my-14 text-center"
          id="contact"
        >
          <SectionHeading
            title={pagesConfig.contact.title}
            description={pagesConfig.contact.description}
          />
          <AnimatedText delay={0.3} className="flex justify-center">
            <Link href="/contact">
              <Button className="rounded-xl">
                <Icons.contact className="mr-2 h-4 w-4" /> {t("Get in Touch")}
              </Button>
            </Link>
          </AnimatedText>
        </AnimatedSection>
      )}
    </div>
  );
}
