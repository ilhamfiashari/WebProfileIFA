import Link from "next/link";

import { Icons } from "../_components/common/icons";
import PageContainer from "../_components/common/page-container";
import { buttonVariants } from "../_components/ui/button";

export default function NotFound() {
  return (
    <PageContainer title="Halaman tidak ditemukan" description="">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-2xl border border-border bg-muted/40 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icons.search className="h-7 w-7" />
        </div>
        <p className="text-sm text-muted-foreground">
          Halaman yang kamu cari tidak tersedia atau sudah tidak aktif.
        </p>
        <Link href="/" className={buttonVariants({ size: "sm" })}>
          Kembali ke Beranda
        </Link>
      </div>
    </PageContainer>
  );
}
