"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function KeamananPerimeterLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Laboratorium Visual Keamanan Perimeter — SYN Flood, Firewall, IDS/IPS, dan DMZ"
      simulations={[{ id: "keamanan-perimeter", label: "Keamanan Perimeter" }]}
    />
  );
}
