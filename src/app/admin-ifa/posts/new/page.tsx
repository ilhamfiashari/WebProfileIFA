import { Column, Heading } from "@once-ui-system/core";
import { ContentForm } from "../../_shared/ContentForm";

export default function NewPostPage() {
  return (
    <Column fillWidth gap="24">
      <Heading variant="heading-strong-xl">New post</Heading>
      <ContentForm kind="posts" />
    </Column>
  );
}
