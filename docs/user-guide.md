# Manual penggunaan NetPro

Masuk ke dashboard HTTPS dengan akun operator yang disediakan pengelola. Untuk sign-in yang gagal atau sertifikat browser yang tidak cocok dengan nama host, cek URL dan akun terlebih dahulu.

![Overview dashboard NetPro](images/dashboard-overview.png)

## Pantau trafik dan perangkat

| Menu | Yang dilihat operator |
| --- | --- |
| **Overview** | Observed traffic menghitung paket yang terlihat di sampel. Policy matches mencatat kecocokan dengan policy aktif. Service health menunjukkan status perangkat yang terdaftar. |
| **Packet Broker** | Pilih perangkat dan rentang waktu untuk melihat trafik HTTP dan TLS. |
| **Policy Server** | Periksa statistik pemrosesan dan aktivitas policy yang dilaporkan perangkat. |
| **Blocklist** | Cari policy dan periksa domain atau alamat IP sebelum menyimpan perubahan. |
| **CSV imports** | Unggah, validasi, tinjau, dan aktifkan policy secara batch. |
| **Enforcement** | Baca status QUIC beta dan Gateway firewall opsional pada lab yang mendukungnya. |

Grafik kosong dapat berarti tidak ada sampel pada rentang yang dipilih. Coba rentang lain, lihat status perangkat, dan pastikan trafik biasa pada segmen yang tepat menghasilkan data baru. Gunakan uji dari sisi client untuk mengonfirmasi dampak policy. Counter policy match saja mengukur kecocokan yang tercatat.

## Kelola policy satu per satu

Di **Blocklist**, periksa daftar policy dan masukkan hostname saja bila membuat policy domain, tanpa skema seperti `https://` atau path. Gunakan kolom IP hanya bila policy tersebut memang mencakup IP yang sudah disetujui. Periksa kembali domain, IP, nama, dan kategori sebelum menyimpan. Untuk demo, pakai objek di lingkungan yang tim kelola, lalu catat policy yang dibuat agar mudah dibersihkan setelah sesi.

## Unggah dan validasi CSV

1. Buka **CSV imports** dan pilih **Download template**. Field wajib ialah `domain`. Field opsional ialah `ip_add`, `name`, dan `category`. IP kosong membuat policy berbasis domain.
2. Pilih file melalui **Choose Files** dan klik **Upload and validate**. Contoh [file untuk latihan validasi](../examples/csv-validation.csv) berisi dua domain valid yang unik, satu duplikat, dan satu baris tanpa domain. Gunakan dataset latihan pada lab yang terpisah dari data operator.
3. Pilih hasil terbaru. Cocokkan jumlah **Input rows**, **Unique valid**, **Duplicates**, dan **Invalid**. Gunakan **Download failed rows** untuk memperbaiki baris yang ditolak.
4. Jika memang disetujui untuk diaktifkan, tinjau kegagalan, centang persetujuan untuk menggunakan baris valid bila diminta, pilih **Review activation**, lalu konfirmasi. Unggahan dan validasi selesai sebelum tahap aktivasi.
5. Sesudah selesai, catat status dan jumlah **Stored** serta **Kafka published**. Publikasi menunjukkan Kafka menerima pembaruan. Konfirmasi sinkronisasi atau dampak dari sisi perangkat merupakan pemeriksaan tersendiri.

## Baca pengaturan opsional

**QUIC blocking** diberi label **Beta**. **Gateway firewall** adalah fitur opsional berbasis IP. Perubahan memerlukan operator key dan backend yang dapat memverifikasi status gateway. Untuk demonstrasi forwarding dan monitoring pada profil .247, cek status awal kedua opsi dan gunakan keduanya dalam kondisi nonaktif. Status yang tidak bisa diverifikasi perlu ditindaklanjuti pada Management VM dan Gateway sebelum demo.

## Periksa riwayat pemantauan

Jika Zabbix tersedia, buka riwayat event dan cocokkan waktu, domain, serta sumber event dengan run yang sedang ditinjau. Saat menggunakan rekaman, sebutkan topologi asalnya. Bukti riwayat HTTPS dari lab sebelumnya mendokumentasikan pengiriman event ke Zabbix pada run tersebut.
