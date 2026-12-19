# Aplikasi Android Tasktify (Capacitor)

Aplikasi Android membungkus frontend Next.js di `frontend/` dengan Capacitor. Backend tetap API Go di VPS (`https://api.tasktify.id`). Firebase dipakai untuk push (FCM), Analytics, dan Crashlytics. Semuanya gratis di paket Spark, jadi tidak perlu Blaze.

## Cara kerjanya

- `npm run build:mobile` membuat versi statis di `frontend/out` (`output: "export"`). Build web biasa (`npm run build`) tidak berubah.
- Halaman detail sekarang memakai query string: `/tasks/detail?id=…`, `/market/detail?id=…`, `/marketplace/detail?id=…`, dan `/penyedia/detail?id=…`. Di web, link lama seperti `/tasks/TSK-1` otomatis di-redirect. Di aplikasi, link lama dari notifikasi diubah oleh `appHref` (`lib/links.ts`).
- Login Google dan reset password kembali ke aplikasi lewat deep link `id.tasktify.app://auth/callback`.
- Login Google dibuka di browser sistem, karena Google menolak login di dalam WebView.
- Push notification di aplikasi lewat FCM. Notifikasi browser (VAPID) tetap berjalan di web.

## Langkah satu kali

### 1. Firebase (paket Spark, gratis)

1. Buat project di <https://console.firebase.google.com>.
2. **Add app**, pilih **Android**, lalu isi package name `id.tasktify.app`.
3. Unduh `google-services.json`, lalu simpan ke `frontend/android/app/google-services.json`. Build akan sengaja gagal jika file ini tidak ada, karena tanpa file ini aplikasi crash saat dibuka.
4. Buka **Crashlytics** dan **Analytics** di menu Firebase, lalu klik "Enable" jika diminta.
5. Buka **Project settings**, lalu **Service accounts**, lalu klik **Generate new private key**. Isi file JSON-nya disimpan sebagai GitHub secret backend bernama `FIREBASE_SERVICE_ACCOUNT` (lihat langkah 3). Jangan commit file ini.

### 2. Supabase

1. Buka **Authentication**, lalu **URL Configuration**, lalu **Redirect URLs**. Tambahkan:
   `id.tasktify.app://auth/callback**`
2. Buka **Project Settings**, lalu **API**, lalu salin key **service_role**. Key ini dipakai backend untuk menghapus akun. Simpan sebagai GitHub secret backend `SUPABASE_SERVICE_ROLE_KEY`, dan **jangan pernah** taruh di frontend.

### 3. GitHub secrets untuk backend (repo TasktifyBE)

Buka **Settings**, lalu **Secrets and variables**, lalu **Actions**, dan tambahkan:

| Secret | Isi |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key dari langkah 2 |
| `FIREBASE_SERVICE_ACCOUNT` | seluruh isi file JSON service account dari langkah 1.5 |

Setelah backend di-deploy:
- Origin aplikasi (`https://localhost` dan `capacitor://localhost`) otomatis diizinkan lewat CORS.
- Migrasi `000026` membuat tabel `user_blocks`, `reports`, dan `device_tokens`.

### 4. Kunci penandatanganan (upload key)

Kunci ini **wajib disimpan baik-baik**. Simpan di password manager atau di dua lokasi backup. Jika hilang, Anda harus meminta reset upload key ke Google.

```bash
cd frontend/android
"C:\Program Files\Android\Android Studio\jbr\bin\keytool" -genkeypair -v -keystore tasktify-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias tasktify
```

Lalu buat `frontend/android/keystore.properties` (sudah masuk `.gitignore`):

```properties
storeFile=tasktify-upload.jks
storePassword=PASSWORD_KEYSTORE
keyAlias=tasktify
keyPassword=PASSWORD_KEY
```

## Build AAB untuk Play Console

```bash
cd frontend
npm ci
npm run cap:sync          # build statis, lalu salin ke project Android
cd android
REM JBR Android Studio = Java 25, Gradle belum mendukungnya; pakai JDK 17–24
set JAVA_HOME=C:\Program Files\Java\jdk-24
gradlew.bat bundleRelease
```

Hasilnya ada di `frontend/android/app/build/outputs/bundle/release/app-release.aab`.

Setiap kali mengunggah versi baru, naikkan `versionCode` (dan `versionName`) di `frontend/android/app/build.gradle`.

Untuk mencoba di HP lewat kabel USB, jalankan `npx cap run android` (aktifkan USB debugging di HP terlebih dulu).

## Play Console: closed testing

1. Buat aplikasi baru, lalu isi **App content**:
   - **Privacy policy**: `https://tasktify.id/privacy-policy`
   - **Data safety**: data yang dikumpulkan adalah nama, email, nomor HP, lokasi persis (saat penyedia membagikan lokasi), foto (avatar, foto task, KTP), pesan chat, serta crash log dan analytics (Firebase). Data dikirim terenkripsi (HTTPS). Pengguna bisa meminta penghapusan data.
   - **Account deletion URL**: `https://tasktify.id/profile` (masuk, lalu pilih "Hapus akun"). Fitur yang sama ada di dalam aplikasi.
   - Isi juga content rating, target audience, dan ads (tidak ada).
2. Buka **Testing**, lalu **Closed testing**, lalu buat track. Unggah AAB, tambahkan daftar email tester, dan kirim untuk review.
3. Akun developer pribadi yang baru wajib menjalankan closed test dengan minimal 12 tester aktif selama 14 hari berturut-turut sebelum boleh mengajukan rilis produksi. Update di tengah closed test tidak mengulang hitungan.

## Fitur yang diwajibkan store

- **Hapus akun**: halaman Profil, bagian "Hapus akun", memanggil `DELETE /me`. Data aplikasi, file, dan login Supabase ikut terhapus. Penghapusan ditolak jika masih ada task yang berjalan.
- **Lapor dan blokir**: di chat, lewat menu ⋮ di kanan atas (Laporkan / Blokir). Di halaman lapak, lewat tombol "Laporkan lapak ini". Admin meninjau laporan di **Admin**, tab **Laporan**.
