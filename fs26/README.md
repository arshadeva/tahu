# FS26 Futsal — game futsal 3D (Android)

Game futsal 3D ringan untuk HP spek rendah (target: Redmi A2), dibangun dengan three.js (WebGL)
dan dibungkus jadi APK Android. Lapangan memakai aset kamu `Lapangan_Futsal_Lantamal_XI.skp`
(lantai biru, pagar kawat, tekstur rumput & pagar diambil dari file itu).

## Cara dapat APK
1. Buka tab **Actions** di GitHub → workflow **Build FS26 Futsal APK** (jalan otomatis tiap ada perubahan di folder `fs26/`, atau klik *Run workflow*).
2. Setelah selesai (±3 menit) buka run-nya → bagian **Artifacts** → unduh **FS26-Futsal-APK** → ekstrak → pasang `FS26-Futsal.apk`.

## Mode
- **Pertandingan Cepat** — klub (Liga Futsal Nusantara, klub fiktif) atau 32 negara; main kandang/tandang atau tonton AI vs AI.
- **Become a Legend** — buat pemain sendiri (nama, posisi, nomor, kulit, rambut, negara), mulai di klub kecil, kamu hanya mengontrol pemainmu (tombol OPER = minta bola), dapat rating tiap laga, XP → poin atribut, tawaran transfer, panggilan timnas.
- **Mode Karier** — pelatih klub: liga 2 putaran, klasemen, dana klub, jual/beli pemain, perkembangan pemain muda.
- **Master League** — mulai dari skuad lemah di Divisi 2, kumpulkan Poin ML, rekrut bintang, promosi/degradasi.
- **Negara** — Piala Dunia Futsal 16 tim: fase grup → perempat final → semi → final (seri = adu penalti).
- **Freestyle** — juggling kaki/lutut/kepala, around the world, stall, kombo & skor terbaik.

## Aturan futsal yang diterapkan
Lapangan 40×20 m, gawang 3×2 m, 2 babak × 20 menit (jam berhenti saat bola mati; durasi nyata bisa diatur 2/3/5/10 menit),
kick-in (bukan lemparan) dengan aturan 4 detik, sepak pojok, lemparan kiper (lawan di luar area penalti),
jarak 5 m saat bola mati, akumulasi pelanggaran — pelanggaran ke-6 dst = penalti kedua dari titik 10 m,
pelanggaran di area = penalti 6 m, kartu kuning, kiper tidak boleh menangkap operan balik teman, adu penalti di laga gugur.

## Kontrol (hitam-putih, 1 joystick + 3 tombol)
| Tombol | Menyerang | Bertahan |
|---|---|---|
| OPER | ketuk = operan datar, tahan = umpan lambung (arah = joystick) | GANTI pemain (Legend: MINTA bola) |
| TEMBAK | tahan = isi tenaga, lepas = tembak; joystick atas/bawah = sudut | REBUT bola |
| LARI | tahan = sprint, ketuk = skill pisada | sprint |

Posisi dan ukuran **semua** tombol bisa diatur: Pengaturan → Atur Tombol (atau dari menu jeda).

## Kenapa ringan
- Pemain = 1 draw call (skinned mesh low-poly). Rambut, baju, celana, kaos kaki menempel ke tulang → tidak ada rambut melayang / baju lepas.
- Penonton = 1 draw call (instancing), animasi sorak dihitung di GPU.
- Tanpa shadow map (bayangan blob), material Lambert, resolusi dinamis otomatis turun bila FPS < 38.
- Pengaturan grafis: Otomatis / Ringan / Sedang / HD.

## Struktur
- `web/` — kode game (Vite + three.js). `npm install && npm run dev` untuk main di browser PC (keyboard: WASD, J=oper, K=tembak, L/Shift=lari).
- `android/` — pembungkus Android (WebView dengan akselerasi hardware, layar landscape penuh).
