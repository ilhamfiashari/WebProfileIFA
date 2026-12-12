import KeamananMultilayerLab from "./KeamananMultilayerLab";

export default async function KeamananMultilayerLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <KeamananMultilayerLab embed={embed === "1"} />;
}
