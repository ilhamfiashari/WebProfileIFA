"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function MobileIpIndirectDirectRoutingLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Mobile IP — Indirect Routing & Direct Routing"
      simulations={[{ id: "mobile-ip-indirect-direct-routing", label: "Mobile IP Routing" }]}
    />
  );
}
