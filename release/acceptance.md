# Penerimaan rilis NetPro untuk UAS

Gunakan satu commit untuk semua pemeriksaan. Catat nama penguji, host, versi VMware/OS, commit dan checksum paket, hasil lulus/gagal, serta lokasi log. Simpan log tanpa kata sandi, token, atau isi jaringan sensitif.

| Tahap | Bukti yang harus disimpan | Status paket ini |
| --- | --- | --- |
| Akses dari host kedua | Clone tag `uas-final` dari NetPro-Documentation dan catat commit | Menunggu uji teman kelompok atau calon operator |
| Instalasi dari VM bersih | Daftar adapter/MAC dan versi paket, alamat test, serta unit systemd yang aktif setelah reboot | Bootstrap per-VM di `main` tersedia; uji dari host kedua masih terbuka |
| Forwarding dan visibilitas .247 | Route langsung, 100 HTTP 200, hasil tangkapan monitor dari kedua arah | Bukti pada host referensi tersedia |
| Build dan akses dashboard | Log npm build, login HTTPS, enam halaman, dan grafik dengan sampel | Build lokal berhasil dan 25/25 test lulus. Paket Management lulus uji HTTPS dan login dengan volume baru pada host referensi. Cek di browser pada host kedua masih terbuka |
| Alur operator | Screenshot validasi CSV, status aktivasi bila disetujui, serta pencatatan status QUIC beta dan firewall opsional | Pada instalasi Management baru, dua dari empat baris CSV disimpan dan dipublikasikan. Rekaman publikasi tetap ada setelah restart |
| Cakupan NPB, Policy Server, dan Zabbix | Kendali layanan, status sinkronisasi, data yang tampil, serta event yang dapat dicocokkan dengan run | Hash binary NPB terverifikasi. Bundle Policy Server dan validasi terintegrasi pada VM baru masih terbuka |
| Materi demo dan komersial | MP4 final, persetujuan media, dan konfirmasi tim PT terhadap isi listing | Draft materi tersedia. Review tim PT menunggu |

## Bukti yang tersedia

- [Bootstrap VM untuk komponen yang sudah dipaketkan](../docs/vm-quickstart.md).
- [Perbandingan HTTP pada dua jalur di host referensi](../evidence/direct-path-comparison.json).
- [Tangkapan segmen langsung pada host referensi](../evidence/direct-segment-capture.json).
- [Uji layanan .247 yang sedang berjalan](../evidence/direct-bridge-running-profile.json).
- [Status layanan dan respons HTTPS pada lab referensi](../evidence/reference-management-health.json).
- [Uji paket Management dari volume kosong dan setelah restart](../evidence/uas-final-management-check.json).
- [Manual instalasi](../docs/installation.md) dan [manual operator](../docs/user-guide.md).

## Paket yang diperlukan sebelum menyebut repo siap deployment klien

1. Gunakan [manifest versi aktif](frozen-baseline.json) untuk menerima bundle dari pemilik Policy Server dan mencocokkan SHA-256. Konfirmasi konfigurasi pemantauan untuk lingkungan tujuan.
2. Berikan panduan dan bundle Policy Server yang disetujui ke penguji. Dari VM bersih pada host kedua, ikuti [paket deployment](../docs/deployment-uas.md) dan ulangi forwarding, pemantauan, startup, dan workflow operator sesuai tabel.
3. Lampirkan log dan commit yang lulus. Tetapkan cakupan fitur yang akan diserahkan kepada klien berdasarkan hasil tersebut. Bukti .247 mendukung forwarding dan pemantauan pasif, dengan validasi enforcement di jalur tersebut masih terbuka.
