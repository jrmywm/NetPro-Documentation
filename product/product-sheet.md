# NetPro

**Inspeksi pada salinan trafik**

NetPro membantu operator jaringan memantau trafik HTTP/TLS dan mengelola policy domain dari satu dashboard. Pada topologi pemantauan pasif, salinan paket dikirim ke perangkat pemantau. Trafik asli tetap berjalan di jalur jaringan yang sudah ada.

## Untuk siapa

Tim operasi jaringan, pengelola infrastruktur, dan mitra yang ingin mengevaluasi pemantauan pasif dan pengelolaan policy di lingkungan mereka.

## Fungsi yang bisa didemokan

- **Pemantauan trafik.** Lihat grafik HTTP/TLS dan status Packet Broker serta Policy Server.
- **Pengelolaan policy.** Tambah policy di dashboard atau unggah CSV, tinjau duplikat dan baris tidak valid, lalu aktifkan secara eksplisit.
- **Penelusuran event.** Tinjau contoh riwayat event HTTPS pada Zabbix dari lab.
- **Pengaturan tambahan.** HTTP/3/QUIC berstatus beta. Gateway firewall merupakan opsi untuk deployment yang mendukungnya.

## Bukti uji lab

Pada uji HTTP di VMware, 100 dari 100 permintaan pada jalur langsung berhasil. Monitor menerima salinan paket dua arah. Di uji interleaved yang sama, p95 waktu total HTTP adalah 6,36 ms pada jalur langsung dan 7,74 ms pada jalur lama yang melewati bridge di VM Virtual TAP. Angka tersebut menggambarkan konfigurasi lab dan beban uji yang dicatat. [Ringkasan pengukuran](../docs/direct-bridge-lab.md#reproduce-the-path-comparison)

## Kebutuhan instalasi

Topologi dengan sumber salinan paket, host yang kompatibel, layanan manajemen dan perangkat pemrosesan NetPro, serta akses operator. Tim deployment meninjau topologi dan cakupan fitur bersama calon pengguna sebelum instalasi. [Manual instalasi](../docs/installation.md)
