"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function Seluler4g5gLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Jaringan Seluler 4G LTE & 5G New Radio"
      simulations={[{ id: "seluler-4g-5g", label: "4G LTE & 5G NR" }]}
    />
  );
}
