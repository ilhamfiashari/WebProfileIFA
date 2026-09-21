import { getT } from "@/i18n/server";
import { getCertificationAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound } from "next/navigation";
import { TranslationEditor } from "../../../_shared/TranslationEditor";
import { CertificationForm } from "../../CertificationForm";

export default async function EditCertificationPage({
  params,
}: { params: Promise<{ id: string }> }) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  const item = await getCertificationAny(token!, id);

  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">
        {t("Edit certification")}
      </h1>
      <CertificationForm
        id={item.id}
        initial={{
          name: item.name,
          issuer: item.issuer,
          issueDate: item.issueDate,
          credentialUrl: item.credentialUrl || "",
          image: item.image || "",
          order: String(item.order),
          published: item.published,
        }}
      />
      <TranslationEditor entity="certification" id={item.id} />
    </div>
  );
}
