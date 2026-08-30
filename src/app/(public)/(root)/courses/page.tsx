import type { Metadata } from "next";

import { getCourses } from "@/utils/api";
import { AnimatedSection } from "../../_components/common/animated-section";
import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import CourseCard from "../../_components/courses/course-card";
import { pagesConfig } from "../../_config/pages";

export const metadata: Metadata = {
  title: pagesConfig.courses.metadata.title,
  description: pagesConfig.courses.metadata.description,
};

export default async function CoursesPage() {
  const courses = await getCourses();

  return (
    <PageContainer title={pagesConfig.courses.title} description={pagesConfig.courses.description}>
      <div className="teaching-history-page">
        {courses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Icons.course className="h-10 w-10 mb-4 text-muted-foreground" />
            <h3 className="text-xl font-semibold text-foreground mb-2">No courses listed yet</h3>
            <p className="text-muted-foreground text-sm">Check back soon.</p>
          </div>
        ) : (
          <div className="mx-auto grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course, index) => (
              <AnimatedSection key={course.id} delay={0.1 * (index + 1)} direction="up">
                <CourseCard course={course} />
              </AnimatedSection>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
