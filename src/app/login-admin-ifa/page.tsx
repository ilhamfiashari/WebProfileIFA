import { Column } from "@once-ui-system/core";
import { LoginForm } from "./LoginForm";

export const metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default function LoginAdminPage() {
  return (
    <Column
      fillWidth
      horizontal="center"
      vertical="center"
      paddingX="16"
      style={{ minHeight: "100vh" }}
    >
      <LoginForm />
    </Column>
  );
}
