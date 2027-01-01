<div align="center">

# yourRESOLUTION

**Karena resolusi tahun baru nggak seharusnya berhenti di Februari.**

Aplikasi mobile *offline-first* untuk mencatat, memecah, mengevaluasi, dan mengunci resolusi 2027—lengkap dengan *graceful streak*, *Time Capsule*, dan *home screen widget* Android.

![Platform](https://img.shields.io/badge/Platform-Android-3DDC84?style=flat-square&logo=android&logoColor=white)
![Expo](https://img.shields.io/badge/Built%20with-Expo-000020?style=flat-square&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-TypeScript-3178C6?style=flat-square&logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/Database-SQLite%20(Offline--First)-1F6F5B?style=flat-square&logo=sqlite&logoColor=white)

[![Download APK](https://img.shields.io/badge/Download-APK%20v1.0.0-1F6F5B?style=for-the-badge&logo=android&logoColor=white)](https://github.com/Tiveson666/your-resolution/releases)

</div>

---

## Download APK (Android)

Aplikasi ini bisa langsung dipasang di HP Android **tanpa Expo Go** atau server lokal (100% *offline-first*).

* **GitHub Releases (disarankan, link permanen):** [github.com/Tiveson666/your-resolution/releases](https://github.com/Tiveson666/your-resolution/releases) (tag `v1.0.0`)
* **Download langsung dari Expo Build (`v1.0.0`, berlaku s.d. 15 Jan 2027):** [yourRESOLUTION-v1.0.0.apk](https://expo.dev/artifacts/eas/pYg7WAViAmBrTbcbd8ADlTKVvI9rwfAOnAbX7dG3NrY.apk)

**Cara instal:**
1. Unduh file `.apk` dari salah satu tautan di atas.
2. Buka file APK di HP Android; jika diminta, izinkan **Instal dari sumber tidak dikenal** (*Install unknown apps*) untuk browser/file manager kamu.
3. Selesai — buka **yourRESOLUTION**, dan opsional tambahkan widget **yourRESOLUTION** ke layar utama.

> **Catatan keamanan:** Karena aplikasi dipasang di luar Google Play Store, Android / Google Play Protect mungkin menampilkan peringatan standar aplikasi dari sumber eksternal. Pilih tetap instal bila kamu mengunduh dari repositori resmi ini, dan gua ga tertarik sama data yang ada di hp lu pada, jadi ga usah takut.

---

## Kenapa `yourRESOLUTION`?

Sebagian besar resolusi tahun baru gagal bukan karena kurang niat, tapi karena tiga hal klasik: target yang ditulis terlalu abstrak, *dashboard* yang terasa kaku seperti tugas kantor, dan sistem *streak* "nol-atau-seratus" yang langsung bikin malas begitu bolong satu hari.

**yourRESOLUTION** dibangun dari ide sederhana di penghujung 2026: bikin ruang personal yang tenang, ringan, 100% tersimpan lokal di HP, dan tetap realistis dipakai sepanjang 2027.

---

## Fitur Utama

### 1. Kartu Resolusi + Alasan ("Kenapa?")
* Kelompokkan target ke dalam 5 kategori: **Karir & Skill**, **Kesehatan**, **Finansial**, **Hobi**, dan **Personal**.
* Dilengkapi kolom **"Kenapa ini penting?"** supaya alasan awal tetap terlihat saat motivasi sedang turun.
* Mendukung ringkasan cepat (**Aktif**, **Selesai**, **Progres**), filter chip kategori, serta **Pin sebagai Prioritas** untuk tampil paling atas dan tersinkron ke *home screen widget*.

### 2. Tiga Tipe Tracker Fleksibel
* **Habit** — catat kebiasaan berulang dengan tombol check-in cepat `+1` langsung dari kartu.
* **Angka (`NUMERIC`)** — pantau akumulasi target terukur dengan satuan bebas (buku, sesi, nominal, dll.).
* **Milestone** — pecah target besar menjadi daftar tahap kecil; mencentang tahap otomatis memperbarui progres utama.

### 3. Halaman Detail, Jurnal Mikro & *Pivot* Target
* Lacak riwayat *check-in* lengkap dengan sinyal kondisi (**On Track**, **Melambat**, **Sesuaikan**) dan catatan mikro harian.
* Penghapusan riwayat *check-in* otomatis mengembalikan angka progres (`current_value`) lewat transaksi SQLite agar data tidak pernah selisih.
* Bebas mengubah status ke **Jeda** atau merevisi target (*edit/pivot*) tanpa harus merasa gagal.

### 4. Evaluasi Bulanan/Kuartalan & *Graceful Streak*
* Beralih antara tinjauan **Bulanan (`Jan–Des`)** dan **Kuartalan (`Q1–Q4`)** untuk tahun 2027.
* **Skor Konsistensi** berbasis proporsi hari aktif terhadap hari yang sudah berjalan.
* **Graceful Streak** — bolong 1 hari tetap menjaga momentum streak tanpa menghitung hari kosong sebagai hari aktif.
* Dilengkapi distribusi sinyal *check-in*, progres per kategori, penanda **Perlu perhatian**, aksi *triage* cepat (**Jeda / Selesai / Lanjutkan / Pivot**), dan sorotan catatan terbaru.

### 5. Time Capsule 2027
* Tulis pesan untuk diri sendiri di masa depan dan kunci otomatis hingga **Akhir Q1**, **Tengah Tahun**, **Akhir 2027**, atau tanggal kustom (`YYYY-MM-DD`).
* Validasi penguncian dilakukan langsung di lapisan *repository* SQLite—isi pesan tidak bisa dibuka sebelum tanggal buka tiba.
* Dikelompokkan otomatis ke status **Siap Dibuka**, **Masih Terkunci**, dan **Sudah Dibuka**.

### 6. Home Screen Widget Android
* Menampilkan hingga **3 resolusi prioritas** (`Dipin`) beserta progres terbarunya langsung di layar utama HP lewat `ResolutionWidget`.
* Diperbarui otomatis setiap kali ada perubahan data di dalam aplikasi serta pembaruan berkala sistem Android (interval minimum 30 menit).

### 7. *Offline-First* & Tema Adaptif
* Seluruh data tersimpan lokal di perangkat tanpa wajib akun, *login*, atau server eksternal.
* Palet minimalis netral dengan aksen hijau *sage* yang otomatis mengikuti **Light Mode** dan **Dark Mode** sistem.

---

## Tech Stack

| Layer | Teknologi | Peran |
| :--- | :--- | :--- |
| Framework & Runtime | **React Native + Expo** | Pengembangan aplikasi mobile lintas layar dengan TypeScript |
| Navigasi | **Expo Router** | *File-based routing* (`src/app/`) dan navigasi stack/tab bawah kustom |
| Database Lokal | **expo-sqlite** | Penyimpanan *offline-first* (`your_resolution.db`) dengan mode WAL, *foreign key*, transaksi, dan migrasi skema v2 |
| Home Screen Widget | **react-native-android-widget** | Widget native Android (`ResolutionWidget`) + *task handler* |
| Build & Distribusi | **EAS Build & expo-dev-client** | *Cloud build* APK Android tanpa menjalankan Android Studio lokal |
| UI & Styling | **React Native `StyleSheet` + Safe Area Context** | Desain minimalis ringan, *dark/light mode*, dan penyesuaian *safe area* |

---

## Skema Database Lokal (`your_resolution.db`)

Database diinisialisasi otomatis dalam mode `WAL` dengan `PRAGMA foreign_keys = ON` dan `user_version` migrasi skema versi **2**.

| Tabel | Peran Utama |
| :--- | :--- |
| `resolutions` | Menyimpan judul, alasan (*why*), kategori, tipe tracker, status, target/progres, satuan, tahun, dan flag `is_pinned_to_widget` |
| `milestones` | Tahap pecahan per resolusi (`ON DELETE CASCADE`), otomatis menyinkronkan hitungan progres untuk tipe `MILESTONE` |
| `check_ins` | Riwayat check-in bertanggal ISO lokal (`YYYY-MM-DD`), delta progres, sinyal kondisi, dan catatan mikro (`ON DELETE CASCADE`) |
| `time_capsules` | Pesan terkunci dengan `unlock_date` dan penanda `opened_at` |

---

## Struktur Proyek

```text
your-resolution/
├── assets/
├── src/
│   ├── app/
│   │   ├── _layout.tsx
│   │   ├── index.tsx                 # Layar Home (ringkasan, filter, quick +1, modal tambah)
│   │   ├── review.tsx                # Evaluasi bulanan/kuartalan & graceful streak
│   │   ├── capsule.tsx               # Time Capsule 2027
│   │   └── resolution/
│   │       └── [id].tsx              # Detail resolusi, milestone, check-in & edit/pivot
│   ├── components/
│   │   ├── BottomNav.tsx
│   │   ├── ProgressBar.tsx
│   │   └── ResolutionCard.tsx
│   ├── constants/
│   │   └── theme.ts
│   ├── db/
│   │   ├── database.ts
│   │   ├── schema.ts
│   │   ├── resolutionRepo.ts
│   │   └── capsuleRepo.ts
│   ├── types/
│   │   └── resolution.ts
│   ├── utils/
│   │   └── date.ts
│   └── widgets/
│       ├── ResolutionWidget.tsx
│       ├── widgetTaskHandler.tsx
│       └── updateResolutionWidget.tsx
├── index.ts                          # Entry point + registrasi widget task handler
├── app.json
├── eas.json
├── package.json
├── tsconfig.json
└── LICENSE
```

---

## Menjalankan Proyek Secara Lokal

### Prasyarat
* **Node.js** versi LTS & **Git**
* HP Android fisik (disarankan) dengan **Expo Go** untuk uji cepat UI, atau **Development Build APK** untuk menguji widget

### 1. Clone & Install Dependensi

```bash
git clone https://github.com/Tiveson666/your-resolution.git
cd your-resolution
npm install
npx expo install
```

### 2. Jalankan Mode Pengembangan (Tanpa Widget)

```bash
npx expo start
```

Scan QR code menggunakan **Expo Go** pada jaringan Wi-Fi yang sama. Jika jaringan lokal memblokir koneksi, jalankan:

```bash
npx expo start --tunnel
```

> **Catatan Windows PowerShell:** Jika perintah `npx` atau `npm` terblokir *Execution Policy*, gunakan akhiran `.cmd` (`npx.cmd` / `npm.cmd`) atau aktifkan kebijakan lokal dengan `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.

### 3. Build APK & Uji Home Screen Widget (EAS Build)

Karena `react-native-android-widget` membutuhkan kode native Android, fitur widget berjalan pada **Development Build** atau **Preview APK** (bukan Expo Go standar).

```bash
# Login ke akun Expo
npx eas-cli@latest login

# Build Development APK di cloud
npx eas-cli@latest build --platform android --profile development

# Jalankan server lokal khusus Development Build setelah APK terpasang
npx expo start --dev-client
```

Untuk APK *standalone* yang bisa langsung dipakai harian tanpa menyalakan server lokal:

```bash
npx eas-cli@latest build --platform android --profile preview
```

### 4. Cek Tipe TypeScript

```bash
npx tsc --noEmit
```

---

## Roadmap

- [x] Setup React Native, Expo Router, TypeScript, dan skema lokal `expo-sqlite`
- [x] Layar Home, kartu resolusi, filter kategori, dan check-in cepat `+1`
- [x] Layar Detail dengan checklist *milestone*, catatan mikro, dan *pivot* target
- [x] Layar Evaluasi bulanan/kuartalan dengan skor konsistensi & *graceful streak*
- [x] Fitur **Time Capsule** (migrasi database v2)
- [x] Konfigurasi **EAS Build** & **Android Home Screen Widget** (`ResolutionWidget`)
- [x] Kustomisasi ikon aplikasi (adaptive, monochrome, favicon) & *splash screen* adaptif (light/dark)
- [x] Rilis APK *preview standalone*
- [ ] Pengingat check-in ringan lokal (`expo-notifications`)
- [ ] Bagian **"Hal yang Ditinggalkan di 2026"** (*anti-resolution*)
- [ ] **Year-in-Review** (*Wrapped-style*) untuk akhir tahun 2027
- [ ] Kunci biometrik/PIN untuk privasi tambahan & *voice note* Time Capsule

---

## Lisensi & Pembuat

Proyek ini berada di bawah lisensi yang tercantum di file [LICENSE](./LICENSE).

Dibuat oleh **Muhammad Fikri Rahmadan** ([@Tiveson666](https://github.com/Tiveson666)).
