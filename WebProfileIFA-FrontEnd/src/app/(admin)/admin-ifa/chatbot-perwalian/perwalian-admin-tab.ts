// Plain module (no "use client") shared by the server-rendered page.tsx and
// the client-side PerwalianAdminTabs.tsx. A "use client" file's non-component
// exports (plain constants, functions) don't come through as real runtime
// values to a Server Component importer — only its component exports do —
// so this constant has to live outside the client boundary to be usable in
// page.tsx's server-side `.includes()` check.
export type PerwalianAdminTab = "mahasiswa" | "kendala" | "dokumen" | "pengaturan" | "riwayat";

export const PERWALIAN_ADMIN_TABS: readonly PerwalianAdminTab[] = [
  "mahasiswa",
  "kendala",
  "dokumen",
  "pengaturan",
  "riwayat",
];
