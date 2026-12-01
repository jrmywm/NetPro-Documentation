# Replikasi NetPro UAS dari VM kosong

Ikuti panduan ini untuk memasang baseline `uas-final` pada PC lain. Mulai dari Management dan jalur lab .247. Tambahkan paket NPB dan Policy Server saat lanjut ke uji integrasi. Source dan paket deployment berada di repo privat, jadi pastikan akun GitHub penguji sudah diberi akses baca. [Rilis privat `uas-final`, commit `e35281a`](https://github.com/jrmywm/Netpro-Guide/tree/uas-final)

## 1. Buat VM dan sambungkan adapter

Gunakan VMware Workstation dan VM x86_64. Aktifkan **Connect at power on**. Buat satu LAN segment bernama `NetPro-PG-AUX` untuk jalur .247 di host penguji. Pakai adapter manajemen terpisah untuk SSH, pengunduhan paket, dan akses dashboard. Isi alamat manajemen sesuai jaringan host sendiri.

| Peran | OS referensi | Adapter manajemen | Adapter data .247 |
| --- | --- | --- | --- |
| Management | Ubuntu 24.04 | Akses SSH dan paket | — |
| Client | Ubuntu 24.04 | Akses SSH | `NetPro-PG-AUX`, `172.26.247.11/24` |
| Gateway/Caddy | Ubuntu 24.04 | Akses SSH | `NetPro-PG-AUX`, `172.26.247.12/24` |
| Monitor | Ubuntu | Akses SSH | `NetPro-PG-AUX`, tanpa IPv4 |
| NPB, untuk uji integrasi | Ubuntu 20.04 | Akses SSH dan API manajemen | Adapter DPDK khusus salinan, sesuai pemetaan lab |
| Policy Server, untuk uji integrasi | Ubuntu 20.04 | Akses SSH dan layanan manajemen | Dapat merangkap VM monitor, dengan adapter monitor khusus |

Cocokkan MAC di VMware dengan hasil `ip -br link` di guest. Nama seperti `ens39` atau `ens37` berasal dari lab referensi. Untuk .247, Client dan Caddy menggunakan LAN segment yang sama. Trafik asli berjalan langsung di segment tersebut dan monitor mengamati salinan. Virtual TAP berada di luar jalur ini.

## 2. Pasang Management

Pada **VM Management Ubuntu 24.04**, pasang prasyarat berikut. Jika `docker-compose-v2` belum ditemukan, aktifkan komponen Ubuntu **Universe** dan jalankan `apt-get update` kembali. Gunakan paket V2 yang menyediakan perintah `docker compose`. [Paket Compose V2 Ubuntu](https://packages.ubuntu.com/en/noble-updates/docker-compose-v2)

```bash
sudo apt-get update
sudo apt-get install -y git openssh-server curl openssl python3 ca-certificates docker.io docker-compose-v2
sudo systemctl enable --now ssh docker
sudo docker compose version
```

Masih pada Management, clone tag persis ini memakai akun GitHub yang mendapat akses. Gunakan credential helper yang disetujui atau URL SSH repo bila akses SSH GitHub sudah disiapkan.

```bash
git clone --branch uas-final --single-branch https://github.com/jrmywm/Netpro-Guide.git netpro-uas-final
cd netpro-uas-final
git rev-parse --short HEAD
python3 deployment/verify-assets.py
cd deployment/management
bash prepare.sh
bash fetch-kafka.sh
sudo docker compose up -d --build --wait --wait-timeout 180
sudo docker compose ps
python3 check.py
```

Pastikan commit-nya `e35281a` dan **26 checksum lulus**. Halaman dashboard dan CSV harus memberi **HTTPS 200**, sementara API CSV tanpa login memberi **401**. `prepare.sh` membuat kredensial dan sertifikat untuk instalasi baru. Jalankan sekali. `schema.sql` dipakai saat volume PostgreSQL pertama kali dibuat. [Panduan privat untuk konfigurasi, backup, dan pemulihan](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/docs/deployment-uas.md)

Dashboard default tersedia di `https://localhost:3443` pada Management. Dari terminal PC penguji, buka tunnel berikut. Ganti `USER` dan `MANAGEMENT_VM_IP` dengan akun SSH dan alamat manajemen yang baru, lalu buka URL tadi di browser. Pada koneksi SSH pertama, cocokkan fingerprint host dengan `sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` dari console VM.

```bash
ssh -N -L 3443:127.0.0.1:3443 USER@MANAGEMENT_VM_IP
```

Gunakan salinan `deployment/management/tls/server.crt` dari VM sendiri bila perlu mempercayai sertifikat lab pada browser PC penguji. Verifikasi fingerprint dari console VM sebelum menambahkannya. Sertifikat publik `server.crt` cukup untuk langkah ini.

## 3. Nyalakan Client, Caddy, dan monitor .247

Pada ketiga guest, aktifkan OpenSSH pada adapter manajemen. Jalankan instalasi paket dari baris yang sesuai.

| Guest | Paket |
| --- | --- |
| Client | `sudo apt-get update && sudo apt-get install -y openssh-server iproute2 curl` |
| Gateway/Caddy | `sudo apt-get update && sudo apt-get install -y openssh-server iproute2 caddy` |
| Monitor | `sudo apt-get update && sudo apt-get install -y openssh-server iproute2 tcpdump` |

Jalankan `sudo systemctl enable --now ssh` di masing-masing guest. Salin satu file ini dari checkout `uas-final` ke home user di ketiga VM. Jalankan `scp` dari **root** checkout pada Management atau PC penguji.

```bash
scp lab/Testing/direct-bridge/install-guest-profile.sh USER@CLIENT_MGMT_IP:~/
scp lab/Testing/direct-bridge/install-guest-profile.sh USER@GATEWAY_MGMT_IP:~/
scp lab/Testing/direct-bridge/install-guest-profile.sh USER@MONITOR_MGMT_IP:~/
```

Di masing-masing VM, ganti nama NIC bila MAC-nya menunjukkan interface yang berbeda. Installer memerlukan adapter data tanpa konfigurasi IPv4 yang sudah terpasang.

| VM | Perintah dari home user |
| --- | --- |
| Client | `sudo bash install-guest-profile.sh client ens39` |
| Gateway | `sudo bash install-guest-profile.sh server ens39` |
| Monitor | `sudo bash install-guest-profile.sh monitor ens37` |

Di Client, cek jalur dan respons Caddy.

```bash
ip -4 route get 172.26.247.12 from 172.26.247.11
curl --noproxy '*' --interface 172.26.247.11 --max-time 5 \
    --write-out '\nHTTP %{http_code}\n' http://172.26.247.12:18080/
```

Route harus melewati NIC data secara langsung dan Caddy harus menjawab **HTTP 200**. Di monitor, jalankan capture berikut dan ulangi curl dari Client. Harus terlihat paket menuju dan kembali dari port `18080`.

```bash
sudo tcpdump -nn -i ens37 'tcp and host 172.26.247.11 and host 172.26.247.12 and port 18080'
```

Untuk hasil 100 request yang tersimpan, gunakan `lab/Testing/direct-bridge/verify_running_profile.py` dari paket privat. Script memakai SSH host keys yang sudah dipercaya dan membutuhkan akses sudo ke capture monitor. Jalankan dari root checkout pada PC penguji setelah memasang Paramiko.

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install paramiko
python lab/Testing/direct-bridge/verify_running_profile.py \
  --client CLIENT_MGMT_IP --server GATEWAY_MGMT_IP --monitor MONITOR_MGMT_IP \
  --user USER --client-nic ens39 --monitor-nic ens37 > direct-bridge-result.json
```

Pada Windows PowerShell, buat venv dengan `py -m venv .venv`, lalu gunakan `.\.venv\Scripts\python.exe` sebagai pengganti `python` pada dua perintah berikutnya. Pada Ubuntu, pasang `python3-venv` bila paket itu belum tersedia. Gunakan alamat manajemen, bukan alamat data, pada argumen SSH. Skrip otomatis mengasumsikan ketiga guest memakai akun dan kata sandi SSH/sudo yang sama. Pemeriksaan manual bisa dipakai bila akun masing-masing guest berbeda. [Profil .247 dan langkah diagnosis](direct-bridge-lab.md)

## 4. Uji alur operator

1. Pada database kosong, buka **Register here** di halaman login untuk membuat akun demo. Setelah login HTTPS berhasil, buka **Overview**, **CSV imports**, dan **Blocklist**. Grafik pada dashboard akan terisi setelah perangkat mengirim telemetri.
2. Unggah `examples/csv-validation.csv` dari paket privat. Untuk database baru, periksa **4 baris, 2 valid unik, 1 duplikat, 1 invalid**. Setelah tinjau dan aktivasi disetujui pada lab, periksa **Stored 2** dan **Kafka published 2**.
3. Cek **Enforcement** untuk melihat status opsi QUIC beta dan Gateway firewall. Dokumentasikan `Unavailable` sesuai status yang tampil jika integrasi gateway tidak terhubung.

Publikasi CSV mengonfirmasi Kafka menerima pembaruan policy. Uji .247 mengonfirmasi forwarding dan salinan paket dua arah. Gunakan bukti terpisah saat memverifikasi penerapan policy di perangkat. [Manual operator privat](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/docs/user-guide.md)

## 5. Lanjutkan instalasi NPB dan Policy Server

Untuk NPB, ikuti bagian NPB pada panduan privat. Jalankan verifikasi hash, siapkan DPDK 22.11.2, lalu isi ID perangkat, URL Management yang dapat dijangkau, dan pemetaan adapter salinan milik host penguji sebelum mengaktifkan unit. Simpan output `systemctl is-active netpro-npb` dan tangkapan statistik jika sampel sudah muncul. [Paket NPB dan konfigurasi](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/docs/deployment-uas.md#npb-pada-vm-x86_64)

Untuk Policy Server, minta paket dari pemilik komponen dan cocokkan SHA-256 dengan manifest `uas-final`. Paket privat saat ini memuat identitas terverifikasi dari proses yang aktif di lab. Instalasi terintegrasi menunggu bundle tersebut. Siapkan konfigurasi Zabbix dan receiver yang sesuai bila dipakai pada host baru. [Manifest versi privat](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/release/frozen-baseline.json)

## 6. Catat hasil PC kedua

| Pemeriksaan | Simpan bukti |
| --- | --- |
| Versi dan adapter | Commit, hasil checksum, versi OS/VMware, dan pemetaan MAC → NIC |
| Management | Hasil `check.py`, login, CSV dan publikasi |
| .247 | 100 respons HTTP 200, route langsung, salinan monitor dua arah, dan jumlah drop dari kernel |
| Setelah reboot terjadwal | Ulangi `check.py`, status `netpro-direct-bridge-lab` di ketiga VM, serta curl dan capture |
| Integrasi komponen | Status NPB dan Policy Server, telemetri, dan bukti Zabbix jika dikonfigurasi |

Di host referensi, Management lulus uji volume kosong, login, publikasi dua policy contoh ke Kafka, dan restart. Jalur .247 lulus 100 request dan capture dua arah. Uji keseluruhan dari VM kosong di PC kedua masih terbuka. [Checklist rilis privat](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/release/acceptance.md) · [Bukti Management](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/evidence/uas-final-management-check.json) · [Bukti .247](https://github.com/jrmywm/Netpro-Guide/blob/uas-final/evidence/direct-bridge-running-profile.json)

## Jika terhenti

- **Clone gagal dengan `Repository not found`.** Cek bahwa Git memakai akun yang sudah punya akses ke Netpro-Guide dan undangan akses sudah diterima.
- **Dashboard memberi 502 atau API belum siap.** Dari `deployment/management`, cek `sudo docker compose ps` dan `sudo docker compose logs --tail 60 backend postgres kafka dashboard`. Gunakan output untuk melihat layanan mana yang belum siap.
- **Curl .247 gagal.** Cocokkan alamat dan MAC adapter, pastikan Client dan Gateway ada di LAN segment yang sama, lalu cek `systemctl status netpro-direct-bridge-lab` pada Gateway. Caddy yang sehat harus mendengarkan pada `172.26.247.12:18080`.
- **HTTP 200 tetapi monitor kosong.** Periksa NIC dan filter capture dari langkah 3. Jika capture tetap kosong, simpan hasil sebagai forwarding yang lulus dan visibilitas yang masih perlu diperiksa pada host tersebut.
