"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function HttpLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi HTTP Lengkap"
      simulations={[
        { id: "http-req-res", label: "1. HTTP Request & Response (4 Tab)" },
        { id: "http-rtt", label: "2. Koneksi Non-Persistent vs Persistent (RTT)" },
        { id: "http-evolution", label: "3. Evolusi HTTP/1.1 → HTTP/2 → HTTP/3" },
        { id: "cli-curl-dns", label: "4. Simulasi CLI (cURL, nslookup, dig)" },
      ]}
    />
  );
}
