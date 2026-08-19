import { notFound } from "next/navigation";
import { Column, Heading } from "@once-ui-system/core";
import { getAdminToken } from "@/lib/adminAuth";
import { getPostAny } from "@/lib/adminApi";
import { ContentForm } from "../../../_shared/ContentForm";

export default async function EditPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = await getAdminToken();
  const post = await getPostAny(token!, slug);

  if (!post) notFound();

  return (
    <Column fillWidth gap="24">
      <Heading variant="heading-strong-xl">Edit post</Heading>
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
    </Column>
  );
}
