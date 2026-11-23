import HttpCookiesLab from "./HttpCookiesLab";

export default async function HttpCookiesLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <HttpCookiesLab embed={embed === "1"} />;
}
