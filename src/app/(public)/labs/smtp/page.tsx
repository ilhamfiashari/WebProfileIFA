import SmtpLab from "./SmtpLab";

export default async function SmtpLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <SmtpLab embed={embed === "1"} />;
}
