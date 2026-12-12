import type { LucideIcon } from "lucide-react";
import { AdminPageHeader } from "./AdminPageHeader";

/** Forms use the same banner dimensions and illustration as every admin list. */
export function AdminFormHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return <AdminPageHeader title={title} description={description} icon={<Icon />} />;
}
