import WifiBssEssScanningLab from "./WifiBssEssScanningLab";

export default async function WifiBssEssScanningLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <WifiBssEssScanningLab embed={embed === "1"} />;
}
