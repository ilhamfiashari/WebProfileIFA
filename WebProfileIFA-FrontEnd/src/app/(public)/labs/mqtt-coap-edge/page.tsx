import MqttCoapEdgeLab from "./MqttCoapEdgeLab";

export default async function MqttCoapEdgeLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <MqttCoapEdgeLab embed={embed === "1"} />;
}
