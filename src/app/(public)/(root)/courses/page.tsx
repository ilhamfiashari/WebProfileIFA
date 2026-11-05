import type { Metadata } from "next";

import { getCourses } from "@/utils/api";
import { MaterialUnavailableDialog } from "../../_components/common/material-unavailable-dialog";
import PageContainer from "../../_components/common/page-container";
import CoursesList from "../../_components/courses/courses-list";
import { pagesConfig } from "../../_config/pages";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("courses");
}

export default async function CoursesPage() {
  await assertMenuVisible("courses");
  const courses = await getCourses();
  const featuredCourseName = "keamanan dalam perangkat lunak";
  const orderedCourses = courses.slice().sort((a, b) => {
    const aIsFeatured = a.name.trim().toLocaleLowerCase("id-ID") === featuredCourseName;
    const bIsFeatured = b.name.trim().toLocaleLowerCase("id-ID") === featuredCourseName;

    return Number(bIsFeatured) - Number(aIsFeatured);
  });

  return (
    <PageContainer title={pagesConfig.courses.title} description={pagesConfig.courses.description}>
      {/* Where a material file route sends a visitor it can't send back to the page they came from. */}
      <MaterialUnavailableDialog />
      <div className="teaching-history-page">
        <CoursesList courses={orderedCourses} />
      </div>
    </PageContainer>
  );
}
