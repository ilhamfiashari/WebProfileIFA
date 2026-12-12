import BluetoothPanPiconetBleLab from "./BluetoothPanPiconetBleLab";

export default async function BluetoothPanPiconetBleLabPage({
  searchParams,
}: {
  searchParams: Promise<{ embed?: string }>;
}) {
  const { embed } = await searchParams;
  return <BluetoothPanPiconetBleLab embed={embed === "1"} />;
}
