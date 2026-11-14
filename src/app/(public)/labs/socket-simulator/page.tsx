import type { Metadata } from "next";
import SocketSimulator from "./SocketSimulator";

export const metadata: Metadata = {
  title: "Simulator Socket Programming TCP dan UDP",
  description:
    "Simulator interaktif socket programming: jalankan program UDP dan TCP Python, lihat paket, header, nomor urut, retransmisi, dan state TCP.",
};

export default async function SocketSimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <SocketSimulator embed={embed === "1"} />;
}
