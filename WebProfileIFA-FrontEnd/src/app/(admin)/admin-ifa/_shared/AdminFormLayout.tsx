import type { ReactNode } from "react";

/** Two-column "add new" layout: the form on the left, tips/preview stacked
 * on the right — shared by every admin create form. */
export function AdminFormLayout({
  form,
  aside,
}: {
  form: ReactNode;
  aside: ReactNode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">{form}</div>
      <aside className="flex flex-col gap-6">{aside}</aside>
    </div>
  );
}
