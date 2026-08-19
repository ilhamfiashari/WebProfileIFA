import { ExperienceForm } from "../ExperienceForm";

export default function NewExperiencePage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">New experience</h1>
      <ExperienceForm />
    </div>
  );
}
