import { getCurrentUser } from "@/lib/userSession";
import { LaporForm } from "./LaporForm";

export default async function LaporPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-2xl text-foreground">Lapor Saran/Bug</h1>
        <p className="text-sm text-muted-foreground">
          Punya saran fitur atau menemukan bug di dashboard ini? Laporkan di sini — sertakan
          screenshot kalau ada bug supaya lebih mudah ditelusuri.
        </p>
      </div>

      <LaporForm />
    </div>
  );
}
