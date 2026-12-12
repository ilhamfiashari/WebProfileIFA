import NatPatVpnLab from "./NatPatVpnLab";

export default async function NatPatVpnLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <NatPatVpnLab embed={embed === "1"} />;
}
