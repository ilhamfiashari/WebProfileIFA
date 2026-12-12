import { getT } from "@/i18n/server";
import type { Metadata } from "next";
import PageContainer from "../../_components/common/page-container";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Privacy Policy"),
    description: t("How visitor data, cookies, and blog subscriptions are handled on this website."),
  };
}

export default async function PrivacyPage() {
  const { t } = await getT();

  return (
    <PageContainer
      title={t("Privacy Policy")}
      description={t(
        "How visitor data, cookies, and blog subscriptions are handled on this website.",
      )}
    >
      <div className="mx-auto max-w-3xl space-y-6 pb-12 text-sm leading-relaxed text-muted-foreground">
        <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            {t("1. Essential Cookies & Session Data")}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {t(
              "Essential cookies keep your language selection, security tokens, and optional Google sign-in session working properly. These cannot be switched off because core site features depend on them.",
            )}
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            {t("2. Privacy-Friendly Analytics")}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {t(
              "With your consent, this site records first-party page visit counts to understand which articles and educational labs are most helpful. No advertising networks or third-party tracking cookies are used.",
            )}
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-card p-6 text-card-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            {t("3. Blog Email Subscriptions")}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {t(
              "When you subscribe to blog updates, your email address is used solely to send article notifications. Every email contains a one-click unsubscribe link, and you can also unsubscribe directly from your signed-in account.",
            )}
          </p>
        </section>
      </div>
    </PageContainer>
  );
}
