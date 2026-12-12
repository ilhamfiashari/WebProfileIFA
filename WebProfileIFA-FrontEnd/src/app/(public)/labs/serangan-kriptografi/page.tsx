import SeranganKriptografiLab from "./SeranganKriptografiLab";

export default async function SeranganKriptografiLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <SeranganKriptografiLab embed={embed === "1"} />;
}
