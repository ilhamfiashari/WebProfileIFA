import { Bot, User } from "lucide-react";
import { getT } from "@/i18n/server";

/** Decorative chat preview for the brand panel of the perwalian gate. */
export async function PerwalianChatIllustration() {
  const { t } = await getT();
  return (
    <div className="mb-10 flex w-72 flex-col gap-3" aria-hidden="true">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white">
          <Bot className="h-5 w-5" />
        </span>
        <p className="rounded-2xl rounded-tl-sm border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-white/85">
          {t("Ada yang bisa saya bantu?")}
        </p>
      </div>
      <div className="flex items-center justify-end gap-3">
        <p className="rounded-2xl rounded-tr-sm border border-white/15 bg-white/10 px-4 py-2.5 text-sm text-white/85">
          {t("Bagaimana cara mengisi KRS?")}
        </p>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white/80">
          <User className="h-4 w-4" />
        </span>
      </div>
      <div className="ml-14 flex w-fit items-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/70" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/70 [animation-delay:150ms]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/70 [animation-delay:300ms]" />
      </div>
    </div>
  );
}
