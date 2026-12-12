import type { Metadata } from "next";
import RoutingLab from "./RoutingLab";

export const metadata: Metadata = {
  title: "Simulator Routing: Static, RIP, OSPF, dan BGP dengan CLI Cisco",
  description:
    "Simulator interaktif static routing, RIP, OSPF, dan BGP pada tiga router, tiga switch, dan enam PC. Ketik perintah IOS, lihat pesan protokol berjalan di kabel, dan cabut kabel untuk melihat konvergensi.",
};

export default async function RoutingLabPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const { embed } = await searchParams;
  return <RoutingLab embed={embed === "1"} />;
}
