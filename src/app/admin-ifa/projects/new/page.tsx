import { Column, Heading } from "@once-ui-system/core";
import { ContentForm } from "../../_shared/ContentForm";

export default function NewProjectPage() {
  return (
    <Column fillWidth gap="24">
      <Heading variant="heading-strong-xl">New project</Heading>
      <ContentForm kind="projects" />
    </Column>
  );
}
