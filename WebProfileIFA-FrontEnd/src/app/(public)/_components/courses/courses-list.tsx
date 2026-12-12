"use client";

import { useMemo, useState } from "react";

import type { CourseEntry } from "@/utils/api";
import { AnimatedSection } from "../common/animated-section";
import { Icons } from "../common/icons";
import CourseCard from "./course-card";
import { useT } from "@/i18n/client";

type SortOption =
  | "default"
  | "name-asc"
  | "name-desc"
  | "materials-first"
  | "no-materials-first"
  | "required-first"
  | "elective-first";

function hasMaterials(course: CourseEntry) {
  return Boolean(course.hasMaterials);
}

export default function CoursesList({ courses }: { courses: CourseEntry[] }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("default");
  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  const visibleCourses = useMemo(() => {
    const matchingCourses = normalizedQuery
      ? courses.filter((course) =>
          [course.name, course.description, course.classification, course.institution]
            .filter(Boolean)
            .some((value) => value?.toLocaleLowerCase("id-ID").includes(normalizedQuery)),
        )
      : courses.slice();

    if (sortBy === "default") return matchingCourses;

    const compareNames = (a: CourseEntry, b: CourseEntry) =>
      a.name.localeCompare(b.name, "id-ID", { sensitivity: "base" });

    return matchingCourses.sort((a, b) => {
      if (sortBy === "name-asc") return compareNames(a, b);
      if (sortBy === "name-desc") return compareNames(b, a);
      if (sortBy === "materials-first") {
        return Number(hasMaterials(b)) - Number(hasMaterials(a)) || compareNames(a, b);
      }
      if (sortBy === "no-materials-first") {
        return Number(hasMaterials(a)) - Number(hasMaterials(b)) || compareNames(a, b);
      }

      const aIsRequired = a.classification === "Wajib";
      const bIsRequired = b.classification === "Wajib";
      if (sortBy === "required-first") {
        return Number(bIsRequired) - Number(aIsRequired) || compareNames(a, b);
      }

      return Number(aIsRequired) - Number(bIsRequired) || compareNames(a, b);
    });
  }, [courses, normalizedQuery, sortBy]);

  if (courses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Icons.course className="mb-4 h-10 w-10 text-muted-foreground" />
        <h3 className="mb-2 text-xl font-semibold text-foreground">{t("No courses listed yet")}</h3>
        <p className="text-sm text-muted-foreground">{t("Check back soon.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-3xl">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_15rem]">
          <div>
            <label htmlFor="course-search" className="sr-only">
              {t("Cari mata kuliah")}
            </label>
            <div className="relative">
              <Icons.search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <input
                id="course-search"
                type="text"
                role="searchbox"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Cari mata kuliah...")}
                className="h-12 w-full rounded-xl border border-border bg-background pl-12 pr-12 text-sm text-foreground shadow-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  aria-label={t("Hapus pencarian")}
                >
                  <Icons.close className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div>
            <label htmlFor="course-sort" className="sr-only">
              {t("Urutkan mata kuliah")}
            </label>
            <select
              id="course-sort"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="default">{t("Urutan utama")}</option>
              <option value="name-asc">{t("Nama A–Z")}</option>
              <option value="name-desc">{t("Nama Z–A")}</option>
              <option value="materials-first">{t("Ada materi dahulu")}</option>
              <option value="no-materials-first">{t("Belum ada materi dahulu")}</option>
              <option value="required-first">{t("MK Wajib dahulu")}</option>
              <option value="elective-first">{t("MK Pilihan dahulu")}</option>
            </select>
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground" aria-live="polite">
          {t("{count} mata kuliah ditemukan", { count: visibleCourses.length })}
        </p>
      </div>

      {visibleCourses.length > 0 ? (
        <div className="mx-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCourses.map((course, index) => (
            <AnimatedSection
              key={course.id}
              delay={Math.min(0.1 * (index + 1), 0.5)}
              direction="up"
            >
              <CourseCard course={course} />
            </AnimatedSection>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center">
          <Icons.search className="mb-4 h-10 w-10 text-muted-foreground" />
          <h3 className="mb-2 text-lg font-semibold text-foreground">
            {t("Mata kuliah tidak ditemukan")}
          </h3>
          <p className="max-w-md px-6 text-sm text-muted-foreground">
            {t("Coba gunakan nama atau kata kunci mata kuliah yang berbeda.")}
          </p>
        </div>
      )}
    </div>
  );
}
