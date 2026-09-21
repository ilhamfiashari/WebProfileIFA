import { getT } from "@/i18n/server";
import { PostForm } from "../_components/PostForm";

export default async function NewPostPage() {
  const { t } = await getT();
  return <PostForm heading={t("Tambah Post Baru")} />;
}
