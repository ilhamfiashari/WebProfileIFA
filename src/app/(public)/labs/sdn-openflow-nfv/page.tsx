import SdnOpenflowNfvLab from "./SdnOpenflowNfvLab";

export default async function SdnOpenflowNfvLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <SdnOpenflowNfvLab embed={embed === "1"} />;
}
