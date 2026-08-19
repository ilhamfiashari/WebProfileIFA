import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Icons } from "../../../_components/common/icons";
import { buttonVariants } from "../../../_components/ui/button";
import { siteConfig } from "../../../_config/site";
import { cn, formatDate } from "../../../_lib/utils";
import { CustomMDX } from "@/components/mdx";
import { getWorkProject } from "@/utils/api";

interface ProjectPageProps {
  params: Promise<{ projectId: string }>;
}

export async function generateMetadata({ params }: ProjectPageProps): Promise<Metadata> {
  const { projectId } = await params;
  const project = await getWorkProject(projectId);
  if (!project) return { title: "Project Not Found" };

  return {
    title: project.metadata.title,
    description: project.metadata.summary,
    alternates: {
      canonical: `${siteConfig.url}/projects/${projectId}`,
    },
  };
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { projectId } = await params;
  const project = await getWorkProject(projectId);

  if (!project) {
    notFound();
  }

  return (
    <article className="container relative max-w-3xl py-6 lg:py-10">
      <Link
        href="/projects"
        className={cn(buttonVariants({ variant: "ghost" }), "absolute left-[-200px] top-14 hidden xl:inline-flex")}
      >
        <Icons.chevronLeft className="mr-2 h-4 w-4" />
        All Projects
      </Link>
      <div>
        <time dateTime={project.metadata.publishedAt} className="block text-sm text-muted-foreground">
          {formatDate(project.metadata.publishedAt)}
        </time>
        {project.metadata.category && (
          <span className="mt-2 inline-flex w-fit items-center px-2.5 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary border border-primary/20">
            {project.metadata.category}
          </span>
        )}
        <h1 className="flex items-center justify-between mt-2 font-heading text-4xl leading-tight lg:text-5xl">
          {project.metadata.title}
          {project.metadata.link && (
            <Link href={project.metadata.link} target="_blank" rel="noopener noreferrer">
              <Icons.externalLink className="w-6 ml-4 text-muted-foreground hover:text-foreground" />
            </Link>
          )}
        </h1>
        <p className="mt-4 text-muted-foreground">{project.metadata.summary}</p>
      </div>

      {project.metadata.image && (
        <Image
          src={project.metadata.image}
          alt={project.metadata.title}
          width={720}
          height={405}
          className="my-8 rounded-md border bg-muted transition-colors"
          priority
        />
      )}

      <div className="prose prose-neutral dark:prose-invert max-w-none blog-content">
        <CustomMDX source={project.content} />
      </div>

      <hr className="mt-12" />
      <div className="flex justify-center py-6 lg:py-10">
        <Link href="/projects" className={cn(buttonVariants({ variant: "ghost" }))}>
          <Icons.chevronLeft className="mr-2 h-4 w-4" />
          All Projects
        </Link>
      </div>
    </article>
  );
}
