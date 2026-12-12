"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function SeranganKriptografiLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="CryptoLab — Model Serangan Kriptografi (COA, KPA, CPA)"
      simulations={[{ id: "serangan-kriptografi", label: "Model Serangan Kriptografi" }]}
    />
  );
}
