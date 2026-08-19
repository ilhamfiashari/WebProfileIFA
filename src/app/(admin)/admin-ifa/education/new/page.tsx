import { EducationForm } from "../EducationForm";

export default function NewEducationPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">New education entry</h1>
      <EducationForm />
    </div>
  );
}
