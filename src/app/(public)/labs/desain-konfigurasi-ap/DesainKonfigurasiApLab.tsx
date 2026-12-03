"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function DesainKonfigurasiApLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Desain & Konfigurasi Access Point Wi-Fi"
      simulations={[{ id: "desain-konfigurasi-ap", label: "Desain & Konfigurasi AP" }]}
    />
  );
}
