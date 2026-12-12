"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function NatPatVpnLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi NAT, PAT & Remote Access VPN — WireGuard vs OpenVPN"
      simulations={[{ id: "nat-pat-vpn", label: "NAT, PAT & VPN" }]}
    />
  );
}
