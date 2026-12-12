"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";

import { Icons } from "../common/icons";
import { Button } from "../ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "../ui/form";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/translate";

const formSchema = z.object({
  name: z.string().min(3, { message: msg("Name must contain at least 3 characters.") }),
  email: z.string().email({ message: msg("Please enter a valid email.") }),
  message: z.string().min(10, { message: msg("Please write something more descriptive.") }),
});

export function ContactForm() {
  const t = useT();
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", email: "", message: "" },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setStatus("idle");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (response.ok) {
        form.reset();
        setStatus("success");
      } else {
        const data = await response.json().catch(() => null);
        setErrorMessage(t(data?.message || "Failed to send message. Please try again."));
        setStatus("error");
      }
    } catch {
      setErrorMessage(t("Could not reach the server. Please try again later."));
      setStatus("error");
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 min-w-full">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("Name")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Icons.user className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input className="h-12 pl-10" placeholder={t("Enter your name")} {...field} />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("Email")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Icons.mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="h-12 pl-10"
                    placeholder={t("Enter your email address")}
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("Message")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Icons.message className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                  <Textarea
                    className="min-h-32 pl-10"
                    placeholder={t("Write your message here...")}
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {status === "success" && (
          <p className="flex items-center gap-2 text-sm text-green-600 dark:text-green-500">
            <Icons.check className="h-4 w-4" />
            {t(
              "Your message has been received! I appreciate your contact and will get back to you shortly.",
            )}
          </p>
        )}
        {status === "error" && (
          <p className="flex items-center gap-2 text-sm text-destructive">
            <Icons.warning className="h-4 w-4" />
            {errorMessage}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="h-12 w-full gap-2"
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <Icons.spinner className="h-4 w-4 animate-spin" />
          ) : (
            <Icons.send className="h-4 w-4" />
          )}
          {t("Send Message")}
        </Button>

        <p className="flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
          <Icons.lock className="h-3.5 w-3.5 shrink-0" />
          {t("Your information is safe and will only be used to respond to your message.")}
        </p>
      </form>
    </Form>
  );
}
