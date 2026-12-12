import React from "react";

import { getT } from "@/i18n/server";
import { ClientPageWrapper } from "./client-page-wrapper";
import PageHeader from "./page-header";

interface PageContainerProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

export default async function PageContainer({ title, description, children }: PageContainerProps) {
  const { t } = await getT();
  return (
    <ClientPageWrapper>
      <div>
        <PageHeader title={t(title)} description={t(description)} />
        <div className="mx-4 sm:mx-6 lg:mx-8 max-w-full overflow-x-hidden">{children}</div>
      </div>
    </ClientPageWrapper>
  );
}
