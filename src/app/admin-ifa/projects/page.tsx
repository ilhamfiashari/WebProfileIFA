import { Button, Column, Heading, Row } from "@once-ui-system/core";
import { getAdminToken } from "@/lib/adminAuth";
import { listAllProjects } from "@/lib/adminApi";
import { ContentTable } from "../_shared/ContentTable";

export default async function AdminProjectsPage() {
  const token = await getAdminToken();
  const projects = await listAllProjects(token!);

  return (
    <Column fillWidth gap="24">
      <Row fillWidth horizontal="between" vertical="center">
        <Heading variant="heading-strong-xl">Projects</Heading>
        <Button href="/admin-ifa/projects/new" prefixIcon="add" size="m">
          New project
        </Button>
      </Row>
      <ContentTable kind="projects" items={projects} />
    </Column>
  );
}
