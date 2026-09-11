import Link from "next/link";

import { Icons } from "./_components/common/icons";
import { buttonVariants } from "./_components/ui/button";

// Covers every public route outside (root) — e.g. dashboard-mahasiswa when its
// menu is hidden — which has no not-found.tsx of its own and would otherwise
// fall through to Next's unstyled default 404.
export default function NotFound() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center px-6">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-2xl border border-border bg-muted/40 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icons.search className="h-7 w-7" />
        </div>
        <h1 className="font-heading text-2xl text-foreground">Halaman tidak ditemukan</h1>
        <p className="text-sm text-muted-foreground">
          Halaman yang kamu cari tidak tersedia atau sudah tidak aktif.
        </p>
        <Link href="/" className={buttonVariants({ size: "sm" })}>
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
