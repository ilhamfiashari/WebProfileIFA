import FtpLab from "./FtpLab";

export default async function FtpLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <FtpLab embed={embed === "1"} />;
}
