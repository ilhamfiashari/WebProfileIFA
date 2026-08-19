import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import BlogCard from "../_components/blogs/blog-card";
import { AnimatedSection } from "../_components/common/animated-section";
import { AnimatedText } from "../_components/common/animated-text";
import { ClientPageWrapper } from "../_components/common/client-page-wrapper";
import { Icons } from "../_components/common/icons";
import ExperienceCard from "../_components/experience/experience-card";
import ProjectCard from "../_components/projects/project-card";
import SkillsCard from "../_components/skills/skills-card";
import { Button, buttonVariants } from "../_components/ui/button";
import { education } from "../_config/education";
import { experiences } from "../_config/experience";
import { pagesConfig } from "../_config/pages";
import { siteConfig } from "../_config/site";
import { featuredSkills } from "../_config/skills";
import { getFeaturedBlogs } from "../_lib/blogs";
import { cn } from "../_lib/utils";
import { getWorkProjects } from "@/utils/api";

export const metadata: Metadata = {
  title: pagesConfig.home.metadata.title,
  description: pagesConfig.home.metadata.description,
  alternates: {
    canonical: siteConfig.url,
  },
};

export default async function IndexPage() {
  const [featuredBlogs, projects] = await Promise.all([getFeaturedBlogs(), getWorkProjects()]);
  const featuredProjects = projects.slice(0, 3);

  return (
    <ClientPageWrapper>
      <section className="space-y-6 pb-8 pt-6 mb-0 md:pb-12 md:py-20 lg:py-32 h-screen flex items-center">
        <div className="container flex max-w-[64rem] flex-col items-center gap-4 text-center -mt-20">
          <Image
            src="/images/avatar.svg"
            height={100}
            width={100}
            sizes="100vw"
            className="bg-primary rounded-full mb-0 h-auto md:mb-2 w-[60%] max-w-[16rem] border-8 border-primary"
            alt="Ilham Firman Ashari"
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
            Informatics Lecturer
          </AnimatedText>
          <div className="mt-4 max-w-[42rem] text-center">
            <p className="leading-normal text-muted-foreground text-sm sm:text-base">
              Informatics lecturer at Institut Teknologi Sumatera (ITERA), working on
              cybersecurity, IoT, and web/mobile development. Main projects: Cemtrack and
              ARTour.
            </p>
          </div>

          <div className="flex flex-col mt-10 items-center justify-center sm:flex-row sm:space-x-4 gap-3">
            <AnimatedText delay={0.6}>
              <Link
                href="/contact"
                className={cn(buttonVariants({ size: "lg" }))}
                aria-label="Contact Ilham Firman Ashari"
              >
                <Icons.contact className="w-4 h-4 mr-2" /> Contact
              </Link>
            </AnimatedText>
            <AnimatedText delay={0.8}>
              <Link
                href="/projects"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
                aria-label="View projects"
              >
                <Icons.work className="w-4 h-4 mr-2" /> Projects
              </Link>
            </AnimatedText>
          </div>
          <AnimatedText delay={1.2}>
            <Icons.chevronDown className="h-6 w-6 mt-10" />
          </AnimatedText>
        </div>
      </section>

      <AnimatedSection direction="up" className="container space-y-6 py-10 my-14" id="education">
        <div className="mx-auto flex max-w-[58rem] flex-col items-center space-y-4 text-center">
          <AnimatedText as="h2" className="font-heading text-3xl leading-[1.1] sm:text-3xl md:text-6xl">
            {pagesConfig.education.title}
          </AnimatedText>
          <AnimatedText
            as="p"
            delay={0.2}
            className="max-w-[85%] leading-normal text-muted-foreground sm:text-lg sm:leading-7"
          >
            {pagesConfig.education.description}
          </AnimatedText>
        </div>
        <div className="mx-auto max-w-2xl space-y-4">
          {education.map((item, index) => (
            <AnimatedSection key={item.id} delay={0.1 * (index + 1)} direction="up">
              <div className="flex items-start gap-4 p-4 sm:p-6 bg-background border border-border rounded-lg">
                <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-primary/10 text-primary">
                  <Icons.education className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-foreground">{item.institution}</h3>
                  <p className="text-sm font-medium text-muted-foreground">
                    {item.degree} — {item.field}
                  </p>
                  <p className="text-sm text-muted-foreground">{item.location}</p>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
        <AnimatedText delay={0.4} className="flex justify-center">
          <Link href="/education">
            <Button variant="outline" className="rounded-xl">
              <Icons.chevronDown className="mr-2 h-4 w-4" /> View All
            </Button>
          </Link>
        </AnimatedText>
      </AnimatedSection>

      <AnimatedSection direction="up" className="container space-y-6 bg-muted py-10 my-14" id="projects">
        <div className="mx-auto flex max-w-[58rem] flex-col items-center space-y-4 text-center">
          <AnimatedText as="h2" className="font-heading text-3xl leading-[1.1] sm:text-3xl md:text-6xl">
            {pagesConfig.projects.title}
          </AnimatedText>
          <AnimatedText
            as="p"
            delay={0.2}
            className="max-w-[85%] leading-normal text-muted-foreground sm:text-lg sm:leading-7"
          >
            {pagesConfig.projects.description}
          </AnimatedText>
        </div>
        <div className="w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full items-stretch">
            {featuredProjects.map((project, index) => (
              <AnimatedSection
                key={project.slug}
                delay={0.1 * (index + 1)}
                direction="up"
                className="h-full w-full min-w-0"
              >
                <ProjectCard project={project} />
              </AnimatedSection>
            ))}
          </div>
        </div>
        <AnimatedText delay={0.4} className="flex justify-center">
          <Link href="/projects">
            <Button variant="outline" className="rounded-xl">
              <Icons.chevronDown className="mr-2 h-4 w-4" /> View All
            </Button>
          </Link>
        </AnimatedText>
      </AnimatedSection>

      <AnimatedSection direction="up" className="container space-y-6 py-10 my-14" id="experience">
        <div className="mx-auto flex max-w-[58rem] flex-col items-center space-y-4 text-center">
          <AnimatedText as="h2" className="font-heading text-3xl leading-[1.1] sm:text-3xl md:text-6xl">
            {pagesConfig.experience.title}
          </AnimatedText>
          <AnimatedText
            as="p"
            delay={0.2}
            className="max-w-[85%] leading-normal text-muted-foreground sm:text-lg sm:leading-7"
          >
            {pagesConfig.experience.description}
          </AnimatedText>
        </div>
        <div className="mx-auto grid justify-center gap-4 md:w-full lg:grid-cols-3">
          {experiences.slice(0, 3).map((experience, index) => (
            <AnimatedSection key={experience.id} delay={0.1 * (index + 1)} direction="up">
              <ExperienceCard experience={experience} />
            </AnimatedSection>
          ))}
        </div>
        <AnimatedText delay={0.4} className="flex justify-center">
          <Link href="/experience">
            <Button variant="outline" className="rounded-xl">
              <Icons.chevronDown className="mr-2 h-4 w-4" /> View All
            </Button>
          </Link>
        </AnimatedText>
      </AnimatedSection>

      <AnimatedSection direction="up" className="container space-y-6 bg-muted py-10 my-14" id="blogs">
        <div className="mx-auto flex max-w-[58rem] flex-col items-center space-y-4 text-center">
          <AnimatedText as="h2" className="font-heading text-3xl leading-[1.1] sm:text-3xl md:text-6xl">
            {pagesConfig.blogs.title}
          </AnimatedText>
          <AnimatedText
            as="p"
            delay={0.2}
            className="max-w-[85%] leading-normal text-muted-foreground sm:text-lg sm:leading-7"
          >
            {pagesConfig.blogs.description}
          </AnimatedText>
        </div>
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
        <AnimatedText delay={0.4} className="flex justify-center">
          <Link href="/blogs">
            <Button variant="outline" className="rounded-xl">
              <Icons.chevronDown className="mr-2 h-4 w-4" /> View All
            </Button>
          </Link>
        </AnimatedText>
      </AnimatedSection>

      <AnimatedSection direction="up" className="container space-y-6 py-10 my-14" id="skills">
        <div className="mx-auto flex max-w-[58rem] flex-col items-center space-y-4 text-center">
          <AnimatedText as="h2" className="font-heading text-3xl leading-[1.1] sm:text-3xl md:text-6xl">
            {pagesConfig.skills.title}
          </AnimatedText>
          <AnimatedText
            as="p"
            delay={0.2}
            className="max-w-[85%] leading-normal text-muted-foreground sm:text-lg sm:leading-7"
          >
            {pagesConfig.skills.description}
          </AnimatedText>
        </div>
        <SkillsCard skills={featuredSkills} />
        <AnimatedText delay={0.4} className="flex justify-center">
          <Link href="/skills">
            <Button variant="outline" className="rounded-xl">
              <Icons.chevronDown className="mr-2 h-4 w-4" /> View All
            </Button>
          </Link>
        </AnimatedText>
      </AnimatedSection>
    </ClientPageWrapper>
  );
}
