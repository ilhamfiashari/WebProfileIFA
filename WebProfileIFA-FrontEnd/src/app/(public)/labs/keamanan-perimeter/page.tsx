import KeamananPerimeterLab from "./KeamananPerimeterLab";

export default async function KeamananPerimeterLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <KeamananPerimeterLab embed={embed === "1"} />;
}
