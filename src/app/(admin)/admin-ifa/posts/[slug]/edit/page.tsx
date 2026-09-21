import { notFound } from "next/navigation";
import { getAdminToken } from "@/lib/adminAuth";
import { getPostAny } from "@/lib/adminApi";
import { PostForm } from "../../_components/PostForm";
import { TranslationEditor } from "../../../_shared/TranslationEditor";

export default async function EditPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = await getAdminToken();
  const post = await getPostAny(token!, slug);

  if (!post) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PostForm
        heading="Edit Post"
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
        }}
      />
      <TranslationEditor entity="post" id={post.id} />
    </div>
  );
}
