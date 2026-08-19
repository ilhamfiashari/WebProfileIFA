import { Metadata } from "next";

import { Icons } from "../../_components/common/icons";
import PageContainer from "../../_components/common/page-container";
import { pagesConfig } from "../../_config/pages";

export const metadata: Metadata = {
  title: pagesConfig.calendar.metadata.title,
  description: pagesConfig.calendar.metadata.description,
};

export default function CalendarPage() {
  const calendarId = process.env.NEXT_PUBLIC_GOOGLE_CALENDAR_ID;

  return (
    <PageContainer title={pagesConfig.calendar.title} description={pagesConfig.calendar.description}>
      {calendarId ? (
        <div className="mx-auto max-w-4xl overflow-hidden rounded-lg border border-border">
          <iframe
            src={`https://calendar.google.com/calendar/embed?src=${encodeURIComponent(calendarId)}&ctz=Asia%2FJakarta`}
            className="w-full h-[600px]"
            style={{ border: 0 }}
            title="Google Calendar"
          />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Icons.calendar className="h-10 w-10 mb-4 text-muted-foreground" />
          <h3 className="text-xl font-semibold text-foreground mb-2">Calendar not configured yet</h3>
          <p className="text-muted-foreground text-sm max-w-md">
            Set <code className="rounded bg-muted px-1.5 py-0.5">NEXT_PUBLIC_GOOGLE_CALENDAR_ID</code>{" "}
            in the environment to embed a public Google Calendar here.
          </p>
        </div>
      )}
    </PageContainer>
  );
}
