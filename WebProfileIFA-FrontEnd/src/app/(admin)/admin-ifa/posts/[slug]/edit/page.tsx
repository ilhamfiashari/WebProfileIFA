import { getT } from "@/i18n/server";
import { getPostAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import { notFound } from "next/navigation";
import { TranslationEditor } from "../../../_shared/TranslationEditor";
import { PostForm } from "../../_components/PostForm";

export default async function EditPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { t } = await getT();
  const { slug } = await params;
  const token = await getAdminToken();
  const post = await getPostAny(token!, slug);

  if (!post) notFound();

  return (
    <PostForm
      heading={t("Edit Post")}
      originalSlug={post.slug}
      initial={{
        slug: post.slug,
        title: post.title,
        summary: post.summary,
        content: post.content,
        image: post.image || "",
        tags: post.tags.map((t) => t.name),
        categoryIds: post.categories.map((c) => c.id),
        published: post.published,
        scheduledAt: post.scheduledAt,
        seoTitle: post.seoTitle || "",
        metaDescription: post.metaDescription || "",
        commentsEnabled: post.commentsEnabled,
        updatedAt: post.updatedAt,
        references: post.references,
        related: (post.related ?? []).map((item) => ({ slug: item.slug, title: item.title })),
        revisionCount: post.revisionCount,
      }}
      belowMain={<TranslationEditor entity="post" id={post.id} wide />}
    />
  );
}
