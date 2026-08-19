import { Metadata } from "next";

import PageContainer from "../../_components/common/page-container";
import { ContactForm } from "../../_components/forms/contact-form";
import { pagesConfig } from "../../_config/pages";

export const metadata: Metadata = {
  title: pagesConfig.contact.metadata.title,
  description: pagesConfig.contact.metadata.description,
};

export default function ContactPage() {
  return (
    <PageContainer title={pagesConfig.contact.title} description={pagesConfig.contact.description}>
      <div className="max-w-xl mx-auto">
        <ContactForm />
      </div>
    </PageContainer>
  );
}
