import { requireAdminUser } from "@/lib/adminAuth";
import { MediaLibraryView } from "./MediaLibraryView";

export default async function MediaLibraryPage() {
  await requireAdminUser();
  return <MediaLibraryView />;
}
