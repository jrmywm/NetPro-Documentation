# Paket Policy Server

Panduan ini menjelaskan paket kandidat Policy Server yang dibuat dari source lokal terbaru di `lab/Implementation/thesis-stack/browser-deployed-source/policy`. Paket ini terpisah dari enforcement binary yang sedang aktif pada VM referensi. Manifest baseline tetap mencatat `artifact: null`; binary enforcement aktif tidak dimasukkan ke repo publik maupun arsip paket.

## Artefak

- Arsip kandidat untuk Ubuntu 20.04 x86_64: [`release/packages/netpro-policy-server-candidate-2026.12.02.tar.gz`](../release/packages/netpro-policy-server-candidate-2026.12.02.tar.gz)
- SHA-256 arsip: [`netpro-policy-server-candidate-2026.12.02.tar.gz.sha256`](../release/packages/netpro-policy-server-candidate-2026.12.02.tar.gz.sha256)
- Executable kandidat terpisah: [`deployment/policy-server/artifacts/netpro-policy-server`](../deployment/policy-server/artifacts/netpro-policy-server)
- SHA-256 executable: [`netpro-policy-server.sha256`](../deployment/policy-server/artifacts/netpro-policy-server.sha256)
- Metadata kandidat: [`release/policy-server-candidate.json`](../release/policy-server-candidate.json)

Executable dibangun pada Ubuntu 20.04 x86_64 dengan DPDK 22.11.2. Build membutuhkan `build-essential`, Meson, Ninja, `pkg-config`, Python 3, `python3-pyelftools`, `libnuma-dev`, `libcurl4-openssl-dev`, `libjansson-dev`, `libsqlite3-dev`, `librdkafka-dev`, dan `libssl-dev`. Runtime memerlukan shared libraries yang disediakan paket-paket tersebut, DPDK 22.11.2, serta `snmp` bila SNMP trap diaktifkan.

Arsip berisi executable dan checksum, source beserta manifest checksum, build script, contoh konfigurasi, installer untuk VM bersih, unit systemd, serta installer DPDK. Sumber DPDK 22.11.2 diambil oleh installer dari `https://fast.dpdk.org/rel/dpdk-22.11.2.tar.xz` dan checksum arsipnya dipatok di script.

## Build ulang

Ekstrak paket lalu jalankan sebagai root di Ubuntu 20.04 x86_64 yang bersih:

```bash
cd netpro-policy-server-candidate-2026.12.02/deployment/policy-server
apt-get update
apt-get install -y build-essential curl meson ninja-build pkg-config python3 python3-pyelftools libnuma-dev libcurl4-openssl-dev libjansson-dev libsqlite3-dev librdkafka-dev libssl-dev
bash install-dpdk.sh
mkdir -p artifacts
bash build.sh artifacts/netpro-policy-server-rebuilt
sha256sum artifacts/netpro-policy-server-rebuilt
```

Build memvalidasi hash source yang dicatat dalam `SOURCE-MANIFEST.json`, menerapkan override lokasi Kafka dan database ke salinan sementara source, lalu menghasilkan binary baru. Langkah ini adalah proses build; binary kandidat yang disertakan belum diuji berjalan pada VM teman.

## Konfigurasi dan pemasangan bersih

Sebelum dijalankan, isi `config/config.cfg` dari `config.cfg.example`: `ID_PS` harus cocok dengan ID Policy Server yang dikenali Management API, dan `HOSTNAME` harus menunjuk ke base URL API yang benar. Tinjau juga parameter buffer, burst, dan periode statistik.

Salin dan edit `policy-server.env.example`:

- `NETPRO_HTTP_PCI`, `NETPRO_TLS_PCI`, dan `NETPRO_RST_PCI` harus dipetakan ke tiga NIC data khusus yang benar. `NETPRO_EAL_ARGS` harus memakai PCI yang sama. Jangan pindahkan NIC management ke DPDK.
- Sesuaikan core list `-l 2,3,4` dengan CPU/core yang tersedia dan dicadangkan untuk dataplane.
- Isi `NETPRO_KAFKA_BROKERS` dengan broker Management/Kafka yang benar. `NETPRO_POLICY_DB` harus menunjuk ke database baru untuk pemasangan bersih; jangan arahkan ke database lama tanpa rencana migrasi yang disetujui dan backup.
- `NETPRO_LOOKUP_MODE=shadow` tersedia sebagai nilai contoh. Pastikan mode yang dikehendaki sebelum layanan dipasang.
- SNMP trap nonaktif secara default. Jika diaktifkan, source merekonstruksi trap dan menggunakan SNMPv2c community `public`; batasi ke jaringan management tepercaya.

Installer hanya untuk VM bersih. Setelah mengedit salinan konfigurasi yang diperlukan, jalankan:

```bash
sudo bash install.sh artifacts/netpro-policy-server
```

Installer menaruh file binary, konfigurasi, environment, dan unit. Ia tidak mengaktifkan atau memulai service. Periksa konfigurasi yang diisi, lalu pengelola VM dapat mengaktifkan `netpro-policy-server.service` secara sadar. Satu cara melihat hasil setelah service dijalankan adalah `systemctl status netpro-policy-server.service` dan `journalctl -u netpro-policy-server.service`.

### Cek instalasi Policy Server lama (baca saja)

Pada VM yang sudah menjalankan Policy Server, pemeriksaan yang aman tetap pada status, versi/hash, path binary, dan log:

```bash
systemctl status netpro-policy.service netpro-policy-server.service --no-pager
systemctl show -p FragmentPath -p ExecStart netpro-policy.service netpro-policy-server.service
pgrep -a -f 'netpro-policy|policyServer'
journalctl -u netpro-policy.service -u netpro-policy-server.service -n 100 --no-pager
```

Temukan path aktual dari `ExecStart`/`FragmentPath` sebelum memeriksa checksum binary atau konfigurasi. Nama unit dan direktori instalasi lama dapat berbeda dari template paket ini. Untuk enforcement lama, dokumentasi ini hanya meminta pemeriksaan baca saja; jangan mengganti binary, mengubah unit, atau memigrasikan database dengan paket kandidat.

Setelah path executable diketahui, catat metadata serta checksum tanpa menjalankannya:

```bash
file /path/dari/ExecStart
sha256sum /path/dari/ExecStart
```

Gunakan opsi versi hanya jika binary lama memang mendukung perintah versi yang tidak memulai service; jika tidak, catat hash dan versi paket OS yang memasangnya (`dpkg-query -S /path/dari/ExecStart`).

## Cakupan source dan batas

Source lokal yang disertakan memiliki pemrosesan packet DPDK, ekstraksi domain HTTP dan TLS, QUIC v1 Initial reassembly, TCP RST dan jalur QUIC CONNECTION_CLOSE, lookup/update policy melalui SQLite dan Kafka, pengiriman heartbeat/statistik ke API, serta monitoring/trap SNMP rekonstruksi. Source monitoring ini bukan pengganti yang terbukti setara dengan layanan monitoring referensi.

Fitur atau parity layanan referensi yang tidak dapat dibuktikan dari source yang tersedia tidak diklaim sebagai setara. Executable enforcement aktif VM referensi tidak dipublikasikan; checksum referensinya tetap dicatat di baseline untuk pembandingan lokal. Paket kandidat ini belum dijalankan atau diuji pada VM teman, dan panduan ini tidak mengarahkan bootstrap VM kosong sebagai prosedur upgrade.
