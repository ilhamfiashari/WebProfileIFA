import MobilitasLayer3MobileIpLab from "./MobilitasLayer3MobileIpLab";

export default async function MobilitasLayer3MobileIpLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <MobilitasLayer3MobileIpLab embed={embed === "1"} />;
}
