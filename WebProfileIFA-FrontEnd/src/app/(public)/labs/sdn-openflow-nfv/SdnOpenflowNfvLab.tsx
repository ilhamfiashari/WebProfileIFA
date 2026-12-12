"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function SdnOpenflowNfvLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Arsitektur SDN, OpenFlow 1.3 & NFV (Service Function Chaining)"
      simulations={[{ id: "sdn-openflow-nfv", label: "SDN, OpenFlow & NFV" }]}
    />
  );
}
