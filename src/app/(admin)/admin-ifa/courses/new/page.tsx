import { CourseForm } from "../CourseForm";

export default function NewCoursePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">New course</h1>
      <CourseForm />
    </div>
  );
}
