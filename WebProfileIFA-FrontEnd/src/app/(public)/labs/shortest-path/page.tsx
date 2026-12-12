import type { Metadata } from "next";
import ShortestPathLab from "./ShortestPathLab";

export const metadata: Metadata = {
  title: "Simulator Dijkstra, Bellman-Ford, dan Distance Vector",
  description:
    "Simulator interaktif algoritma rute terpendek yang dipakai router: Dijkstra (OSPF), Bellman-Ford, dan distance vector (RIP) lengkap dengan link putus dan count-to-infinity.",
};

export default async function ShortestPathPage({ searchParams }: { searchParams: Promise<{ embed?: string }> }) {
  const { embed } = await searchParams;
  return <ShortestPathLab embed={embed === "1"} />;
}
