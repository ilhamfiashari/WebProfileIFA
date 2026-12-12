"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function DnsLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi DNS Iterative vs Recursive & CLI (nslookup / dig)"
      simulations={[
        { id: "dns", label: "1. Simulasi DNS Iterative vs Recursive" },
        { id: "cli-curl-dns", label: "2. Simulasi CLI (cURL, nslookup, dig)" },
      ]}
    />
  );
}
