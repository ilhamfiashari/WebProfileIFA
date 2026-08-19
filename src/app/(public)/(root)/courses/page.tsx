import { Metadata } from "next";

import { AnimatedSection } from "../../_components/common/animated-section";
import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";
import { getCourses } from "@/utils/api";

export const metadata: Metadata = {
  title: pagesConfig.courses.metadata.title,
  description: pagesConfig.courses.metadata.description,
};

export default async function CoursesPage() {
  const courses = await getCourses();

  return (
    <PageContainer title={pagesConfig.courses.title} description={pagesConfig.courses.description}>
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
              <div className="p-6 h-full bg-background border border-border rounded-lg flex flex-col gap-2">
                <Icons.course className="h-6 w-6 text-primary" />
                <h3 className="font-bold text-foreground">{course.name}</h3>
                {(course.code || course.semester) && (
                  <p className="text-sm text-muted-foreground">
                    {[course.code, course.semester].filter(Boolean).join(" · ")}
                  </p>
                )}
                {course.description && (
                  <p className="text-sm text-muted-foreground">{course.description}</p>
                )}
              </div>
            </AnimatedSection>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
