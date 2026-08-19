import { SkillForm } from "../SkillForm";

export default function NewSkillPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">New skill</h1>
      <SkillForm />
    </div>
  );
}
