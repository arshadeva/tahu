# Neo Batavia: Hacker Sim

Game simulasi hacker 3D open-world bergaya GTA. Kamu hidup di kota **Neo Batavia** dan memilih jalanmu sendiri:

- 🛡 **White Hat** — ambil kontrak resmi (uji penetrasi, bug bounty, lacak peretas). Legal, karma naik.
- ☠ **Black Hat** — curi data perusahaan, deface situs, jual data di Pasar Gelap. Untung besar, tapi polisi memburumu.

## Fitur
- Kota 3D: gedung, jalan, lalu lintas (lajur kiri), pejalan kaki, siang/malam
- Karakter manusia 3D low-poly dengan animasi jalan, lari, mengetik
- **Hacking di layar monitor**: kamera zoom ke monitor, layar menampilkan LANGKAH yang harus diikuti.
  Ketik perintahnya atau ketuk tombol kuning, lalu selesaikan minigame:
  crack password, tembus firewall, suntik kode. Jangan biarkan *JEJAK* sampai 100%.
- Pilihan moral di tengah misi: saat uji penetrasi resmi kamu bisa diam-diam mencuri data klien (jadi pengkhianat)
- Jual data di **Pasar Gelap** atau serahkan ke **Kantor Siber** untuk menebus karma
- Sistem buronan ★ (1–5): mobil polisi mengejar; kabur pakai mobil atau sembunyi di dalam gedung
- Curi & kendarai mobil, mobil pribadi di depan apartemen
- Upgrade CPU, VPN, Toolkit, Laptop (hack dari mana saja), ganti warna hoodie
- Karma & gelar: Raja Dark Web · Black Hat · Grey Hat · White Hat · Pahlawan Siber
- HP: peta, status, data, simpan. Simpan otomatis.
- Kontrol keyboard/mouse dan layar sentuh (joystick + tombol)

## Unduh
Buka tab **Releases** di GitHub → ambil file sesuai perangkat:
`NeoBatavia-HackerSim-Android.apk`, `NeoBatavia-HackerSim-Windows.exe`, `NeoBatavia-HackerSim-Linux.AppImage`,
atau `NeoBatavia-HackerSim-Browser.html`.

Semua file dibuat otomatis oleh GitHub Actions (`.github/workflows/hacker-sim.yml`) setiap ada perubahan di folder `hacker-sim/`.

## Kontrol
| PC | HP |
|---|---|
| WASD gerak, Shift lari | Joystick kiri, tombol LARI |
| E aksi | AKSI |
| F masuk/keluar/curi mobil, Spasi rem | MOBIL |
| Tab / P buka HP, Esc tutup | HP, tombol Kembali |
| Seret mouse putar kamera | Geser layar kanan |

## Kembangkan sendiri
```bash
cd hacker-sim
npm install
npm run dev      # main di browser
npm run build    # hasil: dist/index.html (satu file)
```
Struktur: `src/world.js` kota, `src/models.js` model manusia & mobil, `src/ai.js` NPC/lalu lintas/polisi,
`src/hack.js` OS monitor + misi + minigame, `src/main.js` game loop, `android/` pembungkus APK, `desktop/` pembungkus Electron.

> Game fiksi. Semua perusahaan, alamat IP, dan "perintah hacking" di dalamnya rekaan dan tidak berfungsi di dunia nyata.
