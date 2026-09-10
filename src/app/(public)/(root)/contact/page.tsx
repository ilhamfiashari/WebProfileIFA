import type { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import { Icons } from "../../_components/common/icons";
import { ContactForm } from "../../_components/forms/contact-form";
import { pagesConfig } from "../../_config/pages";
import { assertMenuVisible } from "@/lib/menuGuard";
import { getStaticPageMetadata } from "../../_lib/static-page-metadata";

export async function generateMetadata(): Promise<Metadata> {
  return getStaticPageMetadata("contact");
}

export default async function ContactPage() {
  await assertMenuVisible("contact");
  return (
    <PageContainer title={pagesConfig.contact.title} description={pagesConfig.contact.description}>
      <section className="mx-auto grid max-w-6xl overflow-hidden rounded-2xl border border-border bg-background shadow-sm lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)]">
        <div className="flex flex-col justify-center gap-8 bg-muted/60 p-6 sm:p-8 lg:p-10">
          <div>
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Icons.location className="h-6 w-6" />
            </div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-primary">
              Office Address
            </p>
            <h2 className="text-2xl font-bold text-foreground">Gedung D, Ruang D215</h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              Institut Teknologi Sumatera
              <br />
              Jl. Terusan Ryacudu, Way Huwi, Jati Agung
              <br />
              Lampung Selatan 35365
            </p>
          </div>

          <div className="border-t border-border pt-6">
            <p className="mb-2 text-sm font-semibold text-foreground">Email</p>
            <a
              href="mailto:firman.ashari@if.itera.ac.id"
              className="inline-flex items-center gap-2 break-all text-muted-foreground transition-colors hover:text-primary"
            >
              <Icons.gmail className="h-5 w-5 shrink-0" />
              firman.ashari@if.itera.ac.id
            </a>
          </div>
        </div>

        <div className="relative min-h-90 bg-muted lg:min-h-125">
          <iframe
            title="Lokasi Gedung D Institut Teknologi Sumatera"
            src="https://www.google.com/maps?q=Gedung+D+ITERA&output=embed"
            className="absolute inset-0 h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
          <a
            href="https://www.google.com/maps/search/?api=1&query=Gedung+D+ITERA"
            target="_blank"
            rel="noreferrer"
            className="absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-xl border border-border bg-background/95 px-4 py-2 text-sm font-medium text-foreground shadow-md backdrop-blur transition-colors hover:bg-muted"
          >
            Open in Google Maps
            <Icons.externalLink className="h-4 w-4" />
          </a>
        </div>
      </section>

      <div className="mx-auto mt-16 max-w-xl">
        <ContactForm />
      </div>
    </PageContainer>
  );
}
