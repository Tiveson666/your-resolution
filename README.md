# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app<div align="center">

# yourRESOLUTION

**Karena resolusi tahun baru nggak seharusnya berhenti di Februari.**

Aplikasi mobile *offline-first* untuk mencatat, memecah, mengevaluasi, dan mengunci resolusi 2027—lengkap dengan *graceful streak*, *Time Capsule*, dan *home screen widget* Android.

![Platform](https://img.shields.io/badge/Platform-Android-3DDC84?style=flat-square&logo=android&logoColor=white)
![Expo](https://img.shields.io/badge/Built%20with-Expo-000020?style=flat-square&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-TypeScript-3178C6?style=flat-square&logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/Database-SQLite%20(Offline--First)-1F6F5B?style=flat-square&logo=sqlite&logoColor=white)

</div>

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
git clone [https://github.com/Tiveson666/your-resolution.git](https://github.com/Tiveson666/your-resolution.git)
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
- [ ] Kustomisasi ikon aplikasi, *splash screen*, dan rilis APK *preview standalone*
- [ ] Pengingat check-in ringan lokal (`expo-notifications`)
- [ ] Bagian **"Hal yang Ditinggalkan di 2026"** (*anti-resolution*)
- [ ] **Year-in-Review** (*Wrapped-style*) untuk akhir tahun 2027
- [ ] Kunci biometrik/PIN untuk privasi tambahan & *voice note* Time Capsule

---

## Lisensi & Pembuat

Proyek ini berada di bawah lisensi yang tercantum di file [LICENSE](./LICENSE).

Dibuat oleh **Muhammad Fikri Rahmadan** ([@Tiveson666](https://github.com/Tiveson666)).

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
