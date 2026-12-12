import { AdminPageHeader } from "@/app/(admin)/admin-ifa/_shared/AdminPageHeader";
import { getT } from "@/i18n/server";
import { getScheduleActivityAny } from "@/lib/adminApi";
import { getAdminToken } from "@/lib/adminAuth";
import {
  DEFAULT_SESSION_REMINDER_HOURS,
  formatSessionReminderInput,
  parseSessionReminderValue,
} from "@/lib/bimbingan-mode";
import { notFound, redirect } from "next/navigation";
import { ScheduleForm } from "../../ScheduleForm";

export default async function EditScheduleActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { t } = await getT();
  const { id } = await params;
  const token = await getAdminToken();
  if (!token) redirect("/login-admin-ifa");
  const item = await getScheduleActivityAny(token, id);
  if (!item) notFound();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader title={<>{t("Edit kegiatan rutin")}</>} />
      <ScheduleForm
        id={item.id}
        initial={{
          title: item.title,
          category: item.category,
          dayOfWeek: String(item.dayOfWeek),
          startTime: item.startTime,
          endTime: item.endTime,
          className: item.className || "",
          location: item.location || "",
          startDate: item.startDate.slice(0, 10),
          recurrenceWeeks: String(item.recurrenceWeeks),
          order: String(item.order),
          published: item.published,
          quota: item.quota === null || item.quota === undefined ? "" : String(item.quota),
          asyncQuota:
            item.asyncQuota === null || item.asyncQuota === undefined
              ? ""
              : String(item.asyncQuota),
          bimbinganMode: item.bimbinganMode ?? "",
          fillDeadlineHours: String(item.fillDeadlineHours ?? 24),
          sessionReminderHours: formatSessionReminderInput(
            parseSessionReminderValue(
              item.sessionReminderHours,
              (item.fillDeadlineHours ?? 24) > 1 ? DEFAULT_SESSION_REMINDER_HOURS : [],
            ),
          ),
        }}
        exceptionDates={(item.exceptions ?? []).map((exception) => exception.date.slice(0, 10))}
      />
    </div>
  );
}
