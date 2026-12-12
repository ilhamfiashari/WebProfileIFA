import type { Metadata } from "next";
import BlockchainLab from "./BlockchainLab";

export const metadata: Metadata = {
  title: "Simulator Blockchain: Hash, Merkle Tree, Mining, Wallet, dan Jaringan P2P",
  description:
    "Simulator interaktif cara kerja blockchain dengan algoritma sungguhan: SHA-256, pohon Merkle, tanda tangan ECDSA, proof of work, jaringan peer-to-peer, fork, serangan 51%, dan proof of stake.",
};

export default async function BlockchainLabPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const { embed } = await searchParams;
  return <BlockchainLab embed={embed === "1"} />;
}
