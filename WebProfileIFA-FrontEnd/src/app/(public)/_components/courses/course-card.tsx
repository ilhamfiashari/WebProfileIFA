"use client";

import Image from "next/image";
import Link from "next/link";

import type { CourseEntry } from "@/utils/api";
import { Icons } from "../common/icons";
import { buttonVariants } from "../ui/button";
import { useT } from "@/i18n/client";

export default function CourseCard({ course }: { course: CourseEntry }) {
  const t = useT();
  const classification = course.classification === "Wajib" ? "Wajib" : "Pilihan";
  const hasMaterials = Boolean(course.hasMaterials);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-background transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
      <div className="relative aspect-3/2 overflow-hidden bg-muted">
        {course.image ? (
          <Image
            src={course.image}
            alt={t("Illustration for {name}", { name: course.name })}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-linear-to-br from-primary/20 via-muted to-primary/5">
            <Icons.course className="h-12 w-12 text-primary" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <span
          className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
            classification === "Wajib"
              ? "bg-primary/10 text-primary"
              : "border border-border text-muted-foreground"
          }`}
        >
          {course.classification === "Wajib" ? t("MK Wajib") : t("MK Pilihan")}
        </span>

        <h3 className="text-lg font-bold leading-snug text-foreground">{course.name}</h3>

        {course.description && (
          <p className="text-sm leading-relaxed text-muted-foreground">{course.description}</p>
        )}

        {course.institution && (
          <div className="mt-auto flex items-center gap-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <Icons.education className="h-4 w-4 shrink-0 text-primary" />
            <span>{course.institution}</span>
          </div>
        )}

        {hasMaterials && (
          <Link
            href={
              course.name.trim().toLocaleLowerCase("id-ID") === "keamanan dalam perangkat lunak"
                ? "/courses/keamanan-dalam-perangkat-lunak"
                : `/courses/materials/${encodeURIComponent(course.id)}`
            }
            className={buttonVariants({ className: "mt-1 w-full gap-2 rounded-lg" })}
          >
            <Icons.course className="h-4 w-4" />
            {t("Lihat Materi")}
          </Link>
        )}
      </div>
    </article>
  );
}
