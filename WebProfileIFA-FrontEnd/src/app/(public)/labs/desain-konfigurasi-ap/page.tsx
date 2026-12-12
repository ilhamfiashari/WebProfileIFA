import DesainKonfigurasiApLab from "./DesainKonfigurasiApLab";

export default async function DesainKonfigurasiApLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <DesainKonfigurasiApLab embed={embed === "1"} />;
}
