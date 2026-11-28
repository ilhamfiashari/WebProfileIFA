import StreamBlockCipherLab from "./StreamBlockCipherLab";

export default async function StreamBlockCipherLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <StreamBlockCipherLab embed={embed === "1"} />;
}
