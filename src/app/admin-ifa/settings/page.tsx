import { Column, Heading, Text } from "@once-ui-system/core";
import { requireAdminUser } from "@/lib/adminAuth";
import { ChangePasswordForm } from "./ChangePasswordForm";

export default async function AdminSettingsPage() {
  const user = await requireAdminUser();

  return (
    <Column fillWidth gap="24">
      <Heading variant="heading-strong-xl">Settings</Heading>
      <Column gap="4">
        <Text variant="label-strong-s">Signed in as</Text>
        <Text onBackground="neutral-weak">{user.username}</Text>
      </Column>
      <Column gap="12">
        <Text variant="label-strong-s">Change password</Text>
        <ChangePasswordForm />
      </Column>
    </Column>
  );
}
