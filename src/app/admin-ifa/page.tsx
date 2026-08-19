import { Column, Grid, Heading, Row, SmartLink, Text } from "@once-ui-system/core";
import { getAdminToken } from "@/lib/adminAuth";
import { listAllPosts, listAllProjects, listMessages } from "@/lib/adminApi";

function StatCard({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <SmartLink href={href} unstyled>
      <Column
        fillWidth
        padding="24"
        radius="l"
        border="neutral-alpha-weak"
        background="surface"
        gap="4"
      >
        <Text variant="body-default-s" onBackground="neutral-weak">
          {label}
        </Text>
        <Heading variant="display-strong-s">{value}</Heading>
      </Column>
    </SmartLink>
  );
}

export default async function AdminDashboardPage() {
  const token = await getAdminToken();
  const [posts, projects, messages] = await Promise.all([
    listAllPosts(token!),
    listAllProjects(token!),
    listMessages(token!),
  ]);

  const publishedPosts = posts.filter((p) => p.published).length;
  const publishedProjects = projects.filter((p) => p.published).length;

  return (
    <Column fillWidth gap="24">
      <Column gap="4">
        <Heading variant="heading-strong-xl">Dashboard</Heading>
        <Text onBackground="neutral-weak">Overview of your site content.</Text>
      </Column>

      <Grid columns="3" s={{ columns: 1 }} gap="16">
        <StatCard label="Posts (published / total)" value={publishedPosts} href="/admin-ifa/posts" />
        <StatCard
          label="Projects (published / total)"
          value={publishedProjects}
          href="/admin-ifa/projects"
        />
        <StatCard label="Contact messages" value={messages.length} href="/admin-ifa/messages" />
      </Grid>

      <Row fillWidth gap="16" s={{ direction: "column" }}>
        <Column flex={1} gap="4">
          <Text variant="body-default-s" onBackground="neutral-weak">
            Posts
          </Text>
          <Text variant="heading-default-l">
            {publishedPosts} published, {posts.length - publishedPosts} draft
          </Text>
        </Column>
        <Column flex={1} gap="4">
          <Text variant="body-default-s" onBackground="neutral-weak">
            Projects
          </Text>
          <Text variant="heading-default-l">
            {publishedProjects} published, {projects.length - publishedProjects} draft
          </Text>
        </Column>
      </Row>

      <Column gap="12">
        <Row fillWidth horizontal="between" vertical="center">
          <Heading variant="heading-strong-m">Recent messages</Heading>
          <SmartLink href="/admin-ifa/messages">
            <Text variant="label-default-s">View all</Text>
          </SmartLink>
        </Row>
        {messages.length === 0 ? (
          <Text onBackground="neutral-weak">No messages yet.</Text>
        ) : (
          <Column gap="8">
            {messages.slice(0, 5).map((m) => (
              <Row
                key={m.id}
                fillWidth
                padding="16"
                radius="m"
                border="neutral-alpha-weak"
                gap="8"
                s={{ direction: "column" }}
              >
                <Column flex={1} gap="2">
                  <Text variant="label-strong-s">{m.name}</Text>
                  <Text variant="body-default-xs" onBackground="neutral-weak">
                    {m.email}
                  </Text>
                </Column>
                <Text variant="body-default-s" onBackground="neutral-weak" style={{ flex: 2 }}>
                  {m.message.length > 120 ? `${m.message.slice(0, 120)}…` : m.message}
                </Text>
              </Row>
            ))}
          </Column>
        )}
      </Column>
    </Column>
  );
}
