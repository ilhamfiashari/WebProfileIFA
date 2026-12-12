import type { Metadata } from "next";

import { ClientPageWrapper } from "../../_components/common/client-page-wrapper";
import { Icons } from "../../_components/common/icons";
import { ContactForm } from "../../_components/forms/contact-form";
import { siteConfig } from "../../_config/site";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("contact");
}

const MAPS_SEARCH = "https://www.google.com/maps/search/?api=1&query=Gedung+D+ITERA";

function InfoRow({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 pt-0.5">
        <h3 className="font-semibold text-foreground">{title}</h3>
        <div className="mt-1 space-y-0.5 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>
      </div>
    </div>
  );
}

export default async function ContactPage() {
  const { t } = await getT();
  await assertMenuVisible("contact");

  return (
    <ClientPageWrapper>
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <header className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
              {t("Get In Touch")}
            </p>
            <h1 className="mt-3 font-heading text-4xl tracking-tight sm:text-5xl">
              {t("Contact Me")}
            </h1>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              {t("Have a question, collaboration idea, or just want to say hello?")}
              <br className="hidden sm:block" />{" "}
              {t("Feel free to reach out. I'll do my best to get back to you soon.")}
            </p>
          </div>

          <figure className="max-w-xs md:pt-4 md:text-left">
            <Icons.quote className="h-6 w-6 text-primary/40" />
            <blockquote className="mt-2 font-serif text-xl italic leading-snug text-muted-foreground">
              {t("Education is a conversation. Let's keep it going.")}
            </blockquote>
            <figcaption className="mt-3 text-sm text-muted-foreground md:text-right">
              — {siteConfig.authorName}
            </figcaption>
          </figure>
        </header>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <section className="flex flex-col rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8">
            <h2 className="font-heading text-2xl text-foreground">{t("Contact Information")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("Here are the main ways to reach me.")}
            </p>

            <div className="mt-6 space-y-6">
              <InfoRow icon={Icons.location} title={t("Address")}>
                <p>Institut Teknologi Sumatera (ITERA)</p>
                <p>Jl. Terusan Ryacudu, Way Huwi</p>
                <p>Jati Agung, Lampung Selatan 35365</p>
                <p>Indonesia</p>
              </InfoRow>

              <InfoRow icon={Icons.mail} title={t("Email")}>
                <a
                  href="mailto:firman.ashari@if.itera.ac.id"
                  className="break-all transition-colors hover:text-primary"
                >
                  firman.ashari@if.itera.ac.id
                </a>
              </InfoRow>

              <InfoRow icon={Icons.clock} title={t("Office Hours")}>
                <p>{t("Mon – Fri, 08:00 – 17:00 WIB")}</p>
                <p className="text-xs">{t("Typically replies within 1–2 business days.")}</p>
              </InfoRow>
            </div>

            <div className="relative mt-8 min-h-72 flex-1 overflow-hidden rounded-xl border border-border bg-muted">
              <iframe
                title={t("Lokasi Gedung D Institut Teknologi Sumatera")}
                src="https://www.google.com/maps?q=Gedung+D+ITERA&output=embed"
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
              <div className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-lg border border-border bg-background/95 p-3 shadow-md backdrop-blur">
                <div className="flex items-start gap-2">
                  <Icons.location className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Institut Teknologi Sumatera (ITERA)
                    </p>
                    <p className="text-xs text-muted-foreground">Lampung Selatan, 35365</p>
                    <a
                      href={MAPS_SEARCH}
                      target="_blank"
                      rel="noreferrer"
                      className="pointer-events-auto mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      {t("View on Google Maps")}
                      <Icons.externalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-background p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary sm:h-14 sm:w-14">
                <Icons.send className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-heading text-xl text-foreground sm:text-2xl">
                  {t("Send a Message")}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t("Fill out the form below and I'll get back to you soon.")}
                </p>
              </div>
            </div>
            <div className="mt-8">
              <ContactForm />
            </div>
          </section>
        </div>
      </div>
    </ClientPageWrapper>
  );
}
