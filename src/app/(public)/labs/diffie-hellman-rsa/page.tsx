import DiffieHellmanRsaLab from "./DiffieHellmanRsaLab";

export default async function DiffieHellmanRsaLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <DiffieHellmanRsaLab embed={embed === "1"} />;
}
