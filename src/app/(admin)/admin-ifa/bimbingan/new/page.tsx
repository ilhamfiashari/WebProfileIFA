import { ThesisStudentForm } from "../ThesisStudentForm";

export default function NewThesisStudentPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        Tambah mahasiswa bimbingan
      </h1>
      <ThesisStudentForm />
    </div>
  );
}
