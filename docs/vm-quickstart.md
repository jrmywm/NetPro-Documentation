# Konfigurasi VM NetPro dari checkout terbaru

Panduan ini menggunakan skrip `deployment/bootstrap-vm.sh` di branch `main`. Tag `uas-final` tetap menjadi baseline bukti yang dibekukan; skrip bootstrap ditambahkan setelah tag itu dibuat. Jalankan pada **VM Ubuntu baru**, satu perintah sesuai peran. Installer berhenti sebelum memasang paket ketika menemukan layanan atau konfigurasi NetPro lama yang diketahui. Jangan jalankan installer sebagai migrasi otomatis dari VM lama.

## 1. Sambungkan adapter di VMware

Gunakan adapter manajemen untuk SSH dan unduhan. Pasang adapter data Client, Gateway, dan monitor ke LAN segment VMware yang sama, `NetPro-PG-AUX`. Client dan Gateway memakai jalur asli langsung; monitor menerima salinan. Cocokkan MAC adapter di pengaturan VMware dengan output `ip -br link` di setiap guest. Nama NIC referensi (`ens39`, `ens37`) hanya contoh.

| VM | OS | Adapter data |
| --- | --- | --- |
| Management | Ubuntu 24.04 | Tidak perlu |
| Client | Ubuntu 24.04 | `NetPro-PG-AUX`, alamat `172.26.247.11/24` |
| Gateway/Caddy | Ubuntu 24.04 | `NetPro-PG-AUX`, alamat `172.26.247.12/24` |
| Policy monitor | Ubuntu 20.04 atau 24.04 | `NetPro-PG-AUX`, tanpa IPv4 |
| NPB | Ubuntu 20.04 x86_64 | Adapter untuk salinan, perlu dipetakan untuk DPDK |

Di setiap VM, pasang Git dan clone repo yang sama:

```bash
sudo apt-get update
sudo apt-get install -y git
git clone --depth 1 https://github.com/jrmywm/NetPro-Documentation.git netpro-documentation
cd netpro-documentation
git rev-parse HEAD
```

Simpan commit yang ditampilkan bersama hasil uji. Jika VM tidak memiliki akses internet, pindahkan arsip checkout yang sama dan dependensi sistem melalui media yang disetujui administrator. Untuk NPB, arsip DPDK juga harus tersedia atau bisa diunduh oleh installer.

Jika memakai VM lama, ambil snapshot atau backup lalu catat `ip -br addr`, MAC setiap NIC, unit `netpro-*`, dan konfigurasi setempat terlebih dahulu. Skrip `--plan` hanya menunjukkan langkah umum; itu **bukan** pemeriksaan kompatibilitas VM lama. Penggantian stack, migrasi database, dan perubahan adapter lama perlu direncanakan dan diuji pada salinan VM.

## 2. Jalankan perintah sesuai VM

Periksa rencana tanpa perubahan terlebih dahulu bila perlu:

```bash
bash deployment/bootstrap-vm.sh client ens39 --plan
```

Jalankan **hanya** perintah untuk VM yang sedang dikonfigurasi. Ganti `ens39`/`ens37` dengan NIC data yang telah dicocokkan dari MAC. Jangan pilih NIC manajemen.

| VM | Perintah dari root checkout |
| --- | --- |
| Management | `sudo bash deployment/bootstrap-vm.sh management` |
| Client | `sudo bash deployment/bootstrap-vm.sh client ens39` |
| Gateway/Caddy | `sudo bash deployment/bootstrap-vm.sh gateway ens39` |
| Policy monitor | `sudo bash deployment/bootstrap-vm.sh monitor ens37` |
| NPB | `sudo bash deployment/bootstrap-vm.sh npb` |

Management memasang Docker/Compose, membuat secret dan sertifikat baru, memeriksa checksum aset, membangun stack, dan menjalankan pemeriksaan HTTPS. Dashboard berada di `https://localhost:3443` pada VM Management. Gunakan SSH tunnel dari PC operator bila perlu. Installer Client, Gateway, dan monitor memasang dependensi lalu membuat unit systemd yang bertahan setelah reboot.

NPB memasang DPDK 22.11.2 dari arsip yang diverifikasi, lalu menyalin binary yang cocok dengan manifest `uas-final`. Unit NPB **belum diaktifkan** karena ID perangkat, alamat API, adapter DPDK, dan alokasi CPU berbeda pada setiap PC. Isi `/var/lib/netpro/npb/config/config.cfg` dan `/etc/netpro/npb.env` setelah perangkat terdaftar di dashboard, lalu periksa dengan `sudo systemctl enable --now netpro-npb` dan `sudo systemctl is-active netpro-npb`. Simpan konfigurasi sebelumnya jika mengulang pemasangan.

Paket ini belum berisi executable Policy Server yang cocok dengan proses referensi. VM monitor dapat disiapkan sekarang, tetapi menyiapkan NIC monitor tidak sama dengan memasang layanan Policy Server. Identitas executable referensi tercatat di [manifest rilis](../release/frozen-baseline.json). Dapatkan bundle yang cocok dan lakukan uji integrasi terpisah sebelum menyebut pemasangan VM baru lengkap.

## 3. Verifikasi setelah konfigurasi

Pada Management:

```bash
cd ~/netpro-documentation/deployment/management
sudo docker compose ps
python3 check.py
```

Pada Client:

```bash
systemctl is-enabled netpro-direct-bridge-lab
systemctl is-active netpro-direct-bridge-lab
ip -4 route get 172.26.247.12 from 172.26.247.11
curl --noproxy '*' --interface 172.26.247.11 --max-time 5 \
  --write-out '\nHTTP %{http_code}\n' http://172.26.247.12:18080/
```

Pada monitor, jalankan `sudo tcpdump -nn -i ens37 'tcp and host 172.26.247.11 and host 172.26.247.12 and port 18080'`, lalu ulangi curl dari Client. Periksa bahwa capture menampilkan kedua arah. Tes 100 request dengan hasil JSON tersedia di [panduan replikasi](uas-replication.md#3-nyalakan-client-caddy-dan-monitor-247). Verifikasi ini membuktikan jalur dan pemantauan pasif di PC baru. Uji policy pada perangkat dilakukan setelah Policy Server yang cocok tersedia.

Jika `curl` gagal, cek dulu apakah Client dan Gateway berada pada LAN segment yang sama, kedua unit aktif, dan Caddy mendengarkan di port `18080`. Jangan memakai alamat manajemen untuk uji .247.
