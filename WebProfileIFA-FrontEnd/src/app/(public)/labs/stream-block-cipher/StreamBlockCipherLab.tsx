"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function StreamBlockCipherLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="CryptoLab — Stream Cipher (RC4) & Block Cipher (AES, ECB, CBC, CTR, GCM)"
      simulations={[{ id: "stream-block-cipher", label: "Stream & Block Cipher" }]}
    />
  );
}
