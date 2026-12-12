"use client";

import Image from "next/image";
import Link from "next/link";

import { Icons } from "../common/icons";
import { Button } from "../ui/button";
import type { Entry } from "@/utils/api";
import { useT } from "@/i18n/client";

interface ProjectCardProps {
  project: Entry;
}

export default function ProjectCard({ project }: ProjectCardProps) {
  const t = useT();
  return (
    <div className="relative p-6 w-full bg-background border border-border rounded-lg h-full flex flex-col">
      {project.metadata.image && (
        <div className="relative w-full h-50 shrink-0">
          <Image
            className="rounded-lg border border-border object-cover"
            src={project.metadata.image}
            alt={project.metadata.title}
            fill
          />
        </div>
      )}
      <div className="pt-5 space-y-3 flex flex-col grow">
        {project.metadata.category && (
          <span className="inline-flex w-fit items-center px-2.5 py-1 rounded-md text-xs font-medium bg-primary/10 text-primary border border-primary/20">
            {project.metadata.category}
          </span>
        )}
        <h5 className="text-2xl font-bold tracking-tight text-foreground">
          {project.metadata.title}
        </h5>
        <p className="line-clamp-3 font-normal text-muted-foreground grow">
          {project.metadata.summary}
        </p>
        <Link href={`/projects/${project.slug}`} className="mt-auto">
          <Button variant={"default"} className="mt-2 w-full sm:w-auto">
            {t("Read more")}
            <Icons.chevronRight className="w-4 ml-1" />
          </Button>
        </Link>
      </div>
      {project.metadata.link && (
        <a
          href={project.metadata.link}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-4 right-4 p-3 rounded-full bg-background border border-border hidden md:block hover:text-primary transition-colors"
        >
          <Icons.externalLink className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}
