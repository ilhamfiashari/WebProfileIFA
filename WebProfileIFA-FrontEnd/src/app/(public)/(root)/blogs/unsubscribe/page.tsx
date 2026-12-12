import { UnsubscribeClient } from "./UnsubscribeClient";

export default async function BlogUnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <UnsubscribeClient token={typeof token === "string" ? token : ""} />;
}
