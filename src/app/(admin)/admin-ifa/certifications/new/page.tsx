import { CertificationForm } from "../CertificationForm";

export default function NewCertificationPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">New certification</h1>
      <CertificationForm />
    </div>
  );
}
