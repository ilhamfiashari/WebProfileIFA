import ProtokolAutentikasiLab from "./ProtokolAutentikasiLab";

export default async function ProtokolAutentikasiLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <ProtokolAutentikasiLab embed={embed === "1"} />;
}
