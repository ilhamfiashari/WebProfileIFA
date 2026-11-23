import HttpLab from "./HttpLab";

export default async function HttpLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <HttpLab embed={embed === "1"} />;
}
