# Ruang Renungan

Aplikasi untuk menyusun renungan dan khotbah dalam empat bagian: Tinjauan umum, Hermeneutika, Homiletika, dan Renungan/Khotbah. Bisa dipasang di HP dan laptop, dan tetap terbuka saat offline. Bantuan AI membutuhkan internet.

## Menerbitkan di GitHub Pages

1. Buat repositori baru, misalnya `ruang-renungan`. Pada akun GitHub gratis, repositorinya harus **Public**.
2. Pilih **Add file > Upload files**, lalu unggah semua berkas di folder ini langsung ke halaman utama repositori, bukan di dalam folder. Tekan **Commit changes**.
3. Buka **Settings > Pages**. Pada **Source** pilih **Deploy from a branch**, lalu pilih `main` dan `/ (root)`, kemudian **Save**.
4. Tunggu sampai alamatnya muncul di halaman itu: `https://NAMA-ANDA.github.io/ruang-renungan/`

## Memasang sebagai aplikasi

- **Android dan laptop (Chrome):** buka alamatnya, lalu **Pengaturan > Pasang aplikasi**, atau menu Chrome **Instal aplikasi**.
- **iPhone:** buka di Safari, ketuk **Bagikan**, lalu **Tambah ke Layar Utama**.

## Mengaktifkan bantuan AI

1. Buat kunci API di https://platform.claude.com dan isi saldonya. Biaya API terpisah dari langganan Claude.
2. Buat kunci khusus untuk aplikasi ini dan pasang batas biaya.
3. Di aplikasi, buka **Pengaturan**, tempel kunci, lalu tekan **Uji kunci**.

Kunci disimpan di perangkat Anda, bukan di repositori. **Jangan pernah menulis kunci di berkas mana pun di repositori ini**, karena isinya bisa dibaca semua orang. Tanpa kunci, semua fitur selain bantuan AI tetap berjalan.

## Data dan cadangan

Catatan tersimpan hanya di perangkat dan browser yang dipakai, dan tidak tersinkron antarperangkat. Menghapus data browser ikut menghapus catatan. Unduh cadangan secara berkala dari **Renungan/Khotbah > Cadangan**. Cadangan dari versi Claude bisa dipulihkan di sini, dan sebaliknya.

## Isi folder

| Berkas | Kegunaan |
| --- | --- |
| `index.html` | Seluruh tampilan dan logika aplikasi |
| `adaptor.js` | Bantuan AI, penyimpanan perangkat, dan Pengaturan |
| `sw.js` | Membuat aplikasi terbuka saat offline |
| `manifest.webmanifest`, `ikon-*.png` | Nama dan ikon saat dipasang |

## Sumber

Alur hermeneutika dan homiletika mengikuti materi pelatihan Pdm. Paulus Henry, M.Th. Teks TB2 © Lembaga Alkitab Indonesia tidak disertakan; pengguna memasukkannya sendiri. KJV, ASV, WEB, dan YLT adalah domain publik.
