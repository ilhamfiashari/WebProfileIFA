// Shared "Login Tidak Lazim Terdeteksi" popup — shown to both admin and
// students when a login looks like a new device or new location.
export const UNUSUAL_LOGIN: Record<string, string> = {
  "Login Tidak Lazim Terdeteksi": "Unusual Login Detected",
  "Kami mendeteksi akses ke akun Anda dari perangkat dan lokasi yang belum pernah digunakan sebelumnya. Mohon konfirmasi apakah aktivitas ini memang Anda lakukan.":
    "We detected access to your account from a device and location that haven't been used before. Please confirm whether this activity was you.",
  Waktu: "Time",
  Perangkat: "Device",
  Lokasi: "Location",
  "Alamat IP": "IP Address",
  "Tingkat Risiko": "Risk Level",
  Rendah: "Low",
  Sedang: "Medium",
  Tinggi: "High",
  "Jika ini bukan Anda, segera amankan akun untuk melindungi data dan menghentikan sesi mencurigakan.":
    "If this wasn't you, secure your account right away to protect your data and end the suspicious session.",
  "Ya, Ini Saya": "Yes, It's Me",
  "Amankan Akun": "Secure Account",
  "Lokasi tidak diketahui": "Unknown location",
  "Perangkat tidak diketahui": "Unknown device",
};
