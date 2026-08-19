import { Button, Column, Heading, Row } from "@once-ui-system/core";
import { getAdminToken } from "@/lib/adminAuth";
import { listAllPosts } from "@/lib/adminApi";
import { ContentTable } from "../_shared/ContentTable";

export default async function AdminPostsPage() {
  const token = await getAdminToken();
  const posts = await listAllPosts(token!);

  return (
    <Column fillWidth gap="24">
      <Row fillWidth horizontal="between" vertical="center">
        <Heading variant="heading-strong-xl">Posts</Heading>
        <Button href="/admin-ifa/posts/new" prefixIcon="add" size="m">
          New post
        </Button>
      </Row>
      <ContentTable kind="posts" items={posts} />
    </Column>
  );
}
