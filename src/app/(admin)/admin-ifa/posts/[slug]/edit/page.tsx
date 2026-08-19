import { notFound } from "next/navigation";
import { getAdminToken } from "@/lib/adminAuth";
import { getPostAny } from "@/lib/adminApi";
import { ContentForm } from "../../../_shared/ContentForm";

export default async function EditPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = await getAdminToken();
  const post = await getPostAny(token!, slug);

  if (!post) notFound();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-title-sm font-bold text-gray-800 dark:text-white/90">Edit post</h1>
      <ContentForm
        kind="posts"
        originalSlug={post.slug}
        initial={{
          slug: post.slug,
          title: post.title,
          summary: post.summary,
          content: post.content,
          image: post.image || "",
          tag: post.tag || "",
          published: post.published,
        }}
      />
    </div>
  );
}
