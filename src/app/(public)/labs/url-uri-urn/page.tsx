import UrlUriUrnLab from "./UrlUriUrnLab";

export default async function UrlUriUrnLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <UrlUriUrnLab embed={embed === "1"} />;
}
