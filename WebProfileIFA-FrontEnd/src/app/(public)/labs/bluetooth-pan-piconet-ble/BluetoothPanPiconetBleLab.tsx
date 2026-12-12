"use client";

import { ExactSimulationFrame } from "@/components/labs/ExactSimulationFrame";

export default function BluetoothPanPiconetBleLab({ embed }: { embed?: boolean }) {
  return (
    <ExactSimulationFrame
      embed={embed}
      title="Simulasi Bluetooth & Personal Area Network — Piconet, FHSS/AFH, BLE, dan Exposure Notification"
      simulations={[{ id: "bluetooth-pan-piconet-ble", label: "Bluetooth & PAN" }]}
    />
  );
}
