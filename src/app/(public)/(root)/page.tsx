import type { Metadata } from "next";
import Image from "next/image";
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
  getFeaturedCourseIds,
  getGeneralSiteSettings,
  getMenuVisibility,
  getMyThesisProfile,
  getScheduleEvents,
  getSkills,
} from "@/utils/api";
import BlogCard from "../_components/blogs/blog-card";
import MonthlyCalendar from "../_components/calendar/monthly-calendar";
import { AnimatedSection } from "../_components/common/animated-section";
import { AnimatedText } from "../_components/common/animated-text";
import { ClientPageWrapper } from "../_components/common/client-page-wrapper";
import { Icons } from "../_components/common/icons";
import CourseCard from "../_components/courses/course-card";
import SkillsCard from "../_components/skills/skills-card";
import { Button, buttonVariants } from "../_components/ui/button";
import { pagesConfig } from "../_config/pages";
import { isMenuVisible } from "../_config/routes";
import { siteConfig } from "../_config/site";
import { getFeaturedBlogs } from "../_lib/blogs";
import { getStaticPageMetadata } from "../_lib/static-page-metadata";
import { cn } from "../_lib/utils";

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
  const { t } = await getT();
  const calendarMonth = currentJakartaMonth();
  const [
    featuredBlogs,
    education,
    skills,
    courses,
    certifications,
    calendar,
    scheduleResult,
    adminUser,
    adminToken,
    currentUser,
    visibility,
    generalSettings,
  ] = await Promise.all([
    getFeaturedBlogs(),
    getEducation(),
    getSkills(),
    getCourses(),
    getCertifications(),
    getPublicCalendarEvents(calendarMonth.year, calendarMonth.month),
    getScheduleEvents(calendarMonth.year, calendarMonth.month),
    getAdminUser(),
    getAdminToken(),
    getCurrentUser(),
    getMenuVisibility(),
    getGeneralSiteSettings(),
  ]);
  const thesisStudents = adminUser && adminToken ? await listAllThesisStudents(adminToken) : [];
  const isThesisStudent =
    !adminUser && currentUser?.email
      ? (await getMyThesisProfile(currentUser.email)).profile !== null
      : false;
  const calendarEvents = [...calendar.events, ...scheduleResult.events].sort((a, b) =>
    a.start.localeCompare(b.start),
  );
  const featuredSkills = skills
    .slice()
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 6);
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

  return (
    <ClientPageWrapper>
      <section className="relative space-y-6 pb-8 pt-6 mb-0 md:pb-12 md:py-20 lg:py-32 h-screen flex items-center">
        <div className="container flex max-w-256 flex-col items-center gap-4 text-center -mt-20">
          <Image
            src={generalSettings.logoUrl || "/images/logo.png"}
            height={400}
            width={965}
            sizes="100vw"
            className="mb-0 h-auto w-[70%] max-w-md md:mb-2"
            alt={t(generalSettings.siteTitle)}
            priority
          />
          <AnimatedText
            as="h1"
            delay={0.2}
            className="font-heading text-3xl sm:text-5xl md:text-6xl lg:text-7xl"
          >
            {siteConfig.authorName}
          </AnimatedText>
          <AnimatedText
            as="h3"
            delay={0.4}
            className="font-heading text-base sm:text-xl md:text-xl lg:text-2xl"
          >
            {t("Informatics Lecturer")}
          </AnimatedText>
          <div className="mt-4 max-w-168 text-center">
            <p className="leading-normal text-muted-foreground text-sm sm:text-base">
              {generalSettings.tagline
                ? t(generalSettings.tagline)
                : t(
                    "Informatics lecturer at Institut Teknologi Sumatera (ITERA), working on cybersecurity, IoT, and web/mobile development.",
                  )}
            </p>
          </div>

          <div className="flex flex-col mt-10 items-center justify-center sm:flex-row sm:space-x-4 gap-3">
            {isMenuVisible(visibility, "contact") && (
              <AnimatedText delay={0.6}>
                <Link
                  href="/contact"
                  className={cn(buttonVariants({ size: "lg" }))}
                  aria-label={t("Contact Ilham Firman Ashari")}
                >
                  <Icons.contact className="w-4 h-4 mr-2" /> {t("Contact")}
                </Link>
              </AnimatedText>
            )}
            {isMenuVisible(visibility, "projects") && (
              <AnimatedText delay={0.8}>
                <Link
                  href="/projects"
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
                  aria-label={t("View projects")}
                >
                  <Icons.work className="w-4 h-4 mr-2" /> {t("Projects")}
                </Link>
              </AnimatedText>
            )}
          </div>
          <AnimatedText delay={1.2} className="absolute inset-x-0 bottom-6 flex justify-center">
            <Icons.chevronDown className="h-6 w-6" />
          </AnimatedText>
        </div>
      </section>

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
    </ClientPageWrapper>
  );
}
