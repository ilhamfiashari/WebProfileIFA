import type { Metadata } from "next";
import VlanLab from "./VlanLab";

export const metadata: Metadata = {
  title: "Simulator VLAN, Trunk, dan Inter-VLAN Routing dengan CLI Cisco",
  description:
    "Simulator interaktif VLAN dan trunk 802.1Q, router-on-a-stick, dan switch layer 3 (SVI). Ketik perintah IOS di terminal dan lihat paket ARP dan ICMP berjalan di topologi.",
};

export default async function VlanLabPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const { embed } = await searchParams;
  return <VlanLab embed={embed === "1"} />;
}
