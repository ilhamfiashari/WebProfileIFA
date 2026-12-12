import WifiMacRtsCtsLab from "./WifiMacRtsCtsLab";

export default async function WifiMacRtsCtsLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <WifiMacRtsCtsLab embed={embed === "1"} />;
}
