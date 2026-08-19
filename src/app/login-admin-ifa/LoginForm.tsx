"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Column, Feedback, Heading, Input, PasswordInput, Text } from "@once-ui-system/core";

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Sign in failed");
      }

      router.replace("/admin-ifa");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
      setSubmitting(false);
    }
  };

  return (
    <Column
      as="form"
      onSubmit={handleSubmit}
      fillWidth
      maxWidth="xs"
      gap="20"
      padding="32"
      radius="l"
      border="neutral-alpha-weak"
      background="surface"
    >
      <Column gap="4">
        <Heading variant="heading-strong-l">Admin sign in</Heading>
        <Text onBackground="neutral-weak" variant="body-default-s">
          Restricted area.
        </Text>
      </Column>
      <Input
        id="admin-username"
        name="username"
        label="Username"
        autoComplete="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        required
      />
      <PasswordInput
        id="admin-password"
        name="password"
        label="Password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      {error && <Feedback variant="danger" title="Couldn't sign in" description={error} />}
      <Button type="submit" fillWidth size="m" loading={submitting}>
        Sign in
      </Button>
    </Column>
  );
}
