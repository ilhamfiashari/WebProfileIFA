import HashSignatureCaLab from "./HashSignatureCaLab";

export default async function HashSignatureCaLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <HashSignatureCaLab embed={embed === "1"} />;
}
