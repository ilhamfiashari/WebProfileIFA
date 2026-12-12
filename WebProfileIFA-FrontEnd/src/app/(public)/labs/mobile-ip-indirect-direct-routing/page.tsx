import MobileIpIndirectDirectRoutingLab from "./MobileIpIndirectDirectRoutingLab";

export default async function MobileIpIndirectDirectRoutingLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <MobileIpIndirectDirectRoutingLab embed={embed === "1"} />;
}
