"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function MobilitasLayer3MobileIpLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Mobilitas Jaringan Layer 3 & Mobile IP"
      simulations={[{ id: "mobilitas-layer3-mobile-ip", label: "Mobilitas Layer 3 & Mobile IP" }]}
    />
  );
}
