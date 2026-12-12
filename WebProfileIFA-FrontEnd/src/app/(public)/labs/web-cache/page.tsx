import WebCacheLab from "./WebCacheLab";

export default async function WebCacheLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <WebCacheLab embed={embed === "1"} />;
}
