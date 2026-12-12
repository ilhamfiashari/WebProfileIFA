"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function KeamananMultilayerLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Lab Virtual Keamanan Multi-Layer — TLS 1.3, IPsec VPN (ESP), dan WPA3-SAE"
      simulations={[{ id: "keamanan-multilayer", label: "Keamanan Jaringan Multi-Layer" }]}
    />
  );
}
