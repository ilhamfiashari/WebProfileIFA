import DnsLab from "./DnsLab";

export default async function DnsLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <DnsLab embed={embed === "1"} />;
}
