import CipherKlasikLab from "./CipherKlasikLab";

export default async function CipherKlasikLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <CipherKlasikLab embed={embed === "1"} />;
}
