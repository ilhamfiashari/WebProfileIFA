"use client";

import { useState } from "react";
import { Button, Column, Feedback, Input, Textarea } from "@once-ui-system/core";

type Status = "idle" | "submitting" | "success" | "error";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("submitting");
    setErrorMessage("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.message || "Failed to send message");
      }

      setStatus("success");
      setName("");
      setEmail("");
      setMessage("");
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Failed to send message");
    }
  };

  if (status === "success") {
    return (
      <Feedback
        variant="success"
        title="Message sent"
        description="Thanks for reaching out — I'll get back to you soon."
      />
    );
  }

  return (
    <Column as="form" onSubmit={handleSubmit} fillWidth gap="16" maxWidth="s">
      <Input
        id="contact-name"
        name="name"
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <Input
        id="contact-email"
        name="email"
        type="email"
        label="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Textarea
        id="contact-message"
        name="message"
        label="Message"
        lines={6}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        required
      />
      {status === "error" && (
        <Feedback variant="danger" title="Couldn't send your message" description={errorMessage} />
      )}
      <Button type="submit" fillWidth size="m" loading={status === "submitting"}>
        Send message
      </Button>
    </Column>
  );
}
