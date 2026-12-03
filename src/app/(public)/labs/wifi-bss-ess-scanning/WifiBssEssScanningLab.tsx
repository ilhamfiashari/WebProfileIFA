"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function WifiBssEssScanningLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Jaringan Wi-Fi — BSS, ESS, Roaming, dan Scanning"
      simulations={[{ id: "wifi-bss-ess-scanning", label: "Wi-Fi BSS, ESS & Scanning" }]}
    />
  );
}
