import Seluler4g5gLab from "./Seluler4g5gLab";

export default async function Seluler4g5gLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <Seluler4g5gLab embed={embed === "1"} />;
}
