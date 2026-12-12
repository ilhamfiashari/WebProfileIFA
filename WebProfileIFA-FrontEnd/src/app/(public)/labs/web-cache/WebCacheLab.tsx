"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function WebCacheLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Web Cache & Conditional GET"
      simulations={[
        { id: "web-cache", label: "1. Simulasi Web Cache & Conditional GET" },
        { id: "cli-curl-dns", label: "2. Simulasi CLI (cURL Conditional GET)" },
      ]}
    />
  );
}
