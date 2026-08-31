import { ScheduleForm } from "../ScheduleForm";

export default function NewScheduleActivityPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        Tambah kegiatan rutin
      </h1>
      <ScheduleForm />
    </div>
  );
}
