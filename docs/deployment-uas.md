# Paket deployment NetPro UAS

`uas-final` membekukan rilis yang teramati di lab. [Manifest rilis](../release/frozen-baseline.json) mencatat hash executable yang sedang berjalan dan hash aset dashboard yang disajikan oleh nginx. Checkout aktif backend, NPB, dan Policy Server memiliki perubahan lokal. Commit checkout membantu menelusuri asalnya, sedangkan hash menunjukkan artefak yang teramati.

Untuk memasang komponen yang sudah dipaketkan dengan satu perintah di setiap VM, gunakan [quickstart VM](vm-quickstart.md) dari branch `main`. Skrip bootstrap ditambahkan setelah tag `uas-final` dibekukan. [Status executable dan kelengkapan Policy Server](executable-readiness.md) menjelaskan komponen yang tersedia untuk VM baru.

| Peran | Isi paket |
| --- | --- |
| Management | Aset dashboard hasil deployment, source backend yang disalin dari VM, contoh konfigurasi, dan stack Docker Compose |
| PostgreSQL | Skema database dari lab tanpa isi tabel, akun, atau policy |
| Kafka | Kafka 3.6.1 dengan ZooKeeper dan checksum arsip Apache |
| NPB | Binary aktif x86_64, snapshot sumber build, contoh konfigurasi, dan unit systemd |
| Policy Server | Commit asal dan SHA-256 binary aktif. Paket instalasi komponen perlu disediakan melalui pemiliknya |
| Client, Caddy, monitor | Profil lab .247 dan pemeriksaan forwarding serta observasi pasif |
| Zabbix | Bukti dari lab referensi. Siapkan konfigurasi receiver dan item Zabbix yang disetujui bila dipakai pada deployment tujuan |

## Management pada host Linux baru

1. Siapkan Docker Engine dengan Compose, `openssl`, `curl`, dan Python 3. Clone NetPro-Documentation pada tag `uas-final`. [Perintah clone dan persiapan VM](uas-replication.md#2-pasang-management)
2. Dari root repo, jalankan perintah ini di Bash. `prepare.sh` membuat kata sandi database, kunci JWT, token bulk-import, dan sertifikat lab yang baru. File lokal `.env` dan direktori `tls/` menyimpan nilai tersebut.

```sh
python3 deployment/verify-assets.py
cd deployment/management
bash prepare.sh
bash fetch-kafka.sh
docker compose up -d --build --wait --wait-timeout 180
python3 check.py
```

3. Akses `https://localhost:3443` dari host Management dengan browser yang mempercayai `tls/server.crt`. Untuk akses dari mesin operator, gunakan SSH port forwarding atau reverse proxy yang dikelola administrator pada jaringan manajemen terbatas. Untuk reverse proxy, gunakan sertifikat tepercaya sesuai nama host operator dan pertahankan HTTPS loopback ke stack. Konfigurasi referensi mengikat dashboard ke loopback dan menjaga PostgreSQL, Kafka, dan ZooKeeper di jaringan internal Compose.
4. Buat akun demo dari dashboard jika database baru, masuk, dan ikuti [manual operator](user-guide.md). Untuk uji menyalin data dari instalasi lama, gunakan dump dan akun yang diotorisasi oleh pemilik lingkungan.

### Skema dan pemulihan Management

Compose menjalankan `schema.sql` sekali ketika volume PostgreSQL masih kosong. Ini adalah skema awal rilis, termasuk tabel CSV dan outbox. Untuk database yang sudah berisi data, buat backup sebelum migrasi dan tinjau perbedaan skema pada database salinan.

```sh
cd deployment/management
docker compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > netpro-before-upgrade.dump
docker compose stop
```

Untuk pemulihan aplikasi, jalankan lagi image atau checkout rilis yang terakhir lulus dengan project dan konfigurasi yang sama. Data PostgreSQL, Kafka, dan ZooKeeper tersimpan dalam volume. Jika skema ikut berubah, uji restore dump ke project dan volume baru sebelum mengalihkan operator. Simpan `.env` dan sertifikat secara privat agar konfigurasi koneksi dan sesi dapat dipulihkan.

Paket backend menggunakan lockfile dari VM aktif. Perubahan kemasan memindahkan secret dan alamat layanan ke konfigurasi, sementara sertifikat dan akun dibuat per instalasi. Pengaturan operator QUIC dan firewall tetap tampak di dashboard. Ketersediaan kontrol mengikuti integrasi gateway pada lingkungan masing-masing.

## NPB pada VM x86_64

1. Siapkan runtime yang cocok dengan VM referensi, Ubuntu 20.04 dan DPDK 22.11.2, serta `libcurl4` dan `libjansson4`. Gunakan adapter data yang sudah dialokasikan untuk menerima dan menyalurkan salinan lab. Catat port dan adapter manajemen secara terpisah.
2. Jalankan `bash deployment/npb/install.sh --verify` untuk memeriksa SHA-256. Pada VM baru gunakan `sudo bash deployment/npb/install.sh` untuk menyiapkan executable dan unit. Installer memeriksa library yang tertaut dan keberadaan instalasi sebelumnya.
3. Isi `/var/lib/netpro/npb/config/config.cfg` menggunakan ID perangkat yang terdaftar di Management, URL API manajemen, dan pengaturan lab. Isi `NPB_EAL_ARGS` pada `/etc/netpro/npb.env` sesuai CPU, driver, dan urutan adapter yang telah dipetakan oleh administrator.
4. Setelah wiring dan konfigurasi terverifikasi, jalankan `sudo systemctl enable --now netpro-npb`. Cek `systemctl is-active netpro-npb`, `journalctl -u netpro-npb -n 50`, dan apakah sampel muncul di halaman Packet Broker.
5. Untuk rollback, hentikan unit, gunakan konfigurasi dan executable dari rilis terakhir yang lulus, lalu jalankan unit kembali. Cocokkan checksum serta hasil pemeriksaan kesehatan.

### Menyiapkan DPDK pada VM NPB baru

Jika VM belum memiliki DPDK 22.11.2, siapkan library berikut dan build dari arsip rilis upstream. Setelah pemasangan, installer NPB memeriksa library yang dibutuhkan executable.

```sh
sudo apt-get update
sudo apt-get install -y build-essential curl meson ninja-build pkg-config \
  python3-pyelftools libnuma-dev libcurl4 libjansson4
curl -fLO https://fast.dpdk.org/rel/dpdk-22.11.2.tar.xz
printf '%s  %s\n' af64bdda15087ff8d429894b9ea6cbbbb6ee7a932bdb344f82b0dc366379a2d4 dpdk-22.11.2.tar.xz | sha256sum -c -
tar -xf dpdk-22.11.2.tar.xz
cd dpdk-stable-22.11.2
meson setup build -Dplatform=generic -Dtests=false
ninja -C build
sudo ninja -C build install
sudo ldconfig
pkg-config --modversion libdpdk
```

## Policy Server dan profil .247

Gunakan [manifest rilis](../release/frozen-baseline.json) saat menerima paket Policy Server dari pemilik komponen. Untuk memeriksa file lokal terhadap proses referensi, jalankan `python3 deployment/verify-assets.py --policy-artifact /path/to/binary`. Penerimaan instalasi membutuhkan bundle Policy Server, pengaturan lokasi perangkat, dan validasi ulang oleh penguji.

Untuk Client, Gateway/Caddy, dan monitor, ikuti [profil direct bridge](direct-bridge-lab.md). Uji 100 HTTP dan salinan dua arah mengukur forwarding dan observasi pasif. Jalur data asli .247 terpisah dari Virtual TAP.
