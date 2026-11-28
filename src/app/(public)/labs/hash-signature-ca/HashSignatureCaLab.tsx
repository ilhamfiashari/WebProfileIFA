"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function HashSignatureCaLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="CryptoLab — SHA-256, HMAC, Digital Signature (ECDSA), dan Certificate Authority"
      simulations={[{ id: "hash-signature-ca", label: "Hash, Signature & CA" }]}
    />
  );
}
