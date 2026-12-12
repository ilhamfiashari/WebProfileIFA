"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function DiffieHellmanRsaLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="CryptoLab — Diffie-Hellman, RSA, Square-and-Multiply, dan Session Key"
      simulations={[{ id: "diffie-hellman-rsa", label: "Diffie-Hellman & RSA" }]}
    />
  );
}
