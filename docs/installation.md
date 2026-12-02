# Manual instalasi NetPro

Manual ini mencakup penyiapan segmen uji langsung dari VM bersih dan pemasangan dashboard pada Management VM yang sudah memiliki layanan NetPro. Gunakan [daftar penerimaan rilis](../release/acceptance.md) untuk mencatat hasil instalasi.

## 1. Siapkan host dan akses

- Siapkan VMware Workstation, tiga VM Linux untuk Client, Gateway/Caddy, dan Policy Server monitor, serta adapter manajemen untuk akses SSH. Untuk demo dashboard yang lengkap, siapkan juga Management VM dan layanan NPB serta Policy Server.
- Clone NetPro-Documentation pada tag `uas-final`. Catat commit yang dipakai dan simpan konfigurasi jaringan VM yang sudah ada sebelum mengubah adapter.
- Pastikan subnet uji `172.26.247.0/24` kosong di host baru. Gunakan alamat dan port dari manual ini untuk segmen lab yang terisolasi. Simpan SSH host key dari console atau inventaris yang dipercaya.
- Gunakan akun lab dari pengelola, sertifikat HTTPS yang dipercaya browser, dan nama host yang sesuai dengan sertifikat. Kata sandi, kunci privat TLS, serta operator key disediakan melalui saluran internal.

## 2. Siapkan Client, Gateway, dan monitor

Jalankan di VM Ubuntu dengan akses paket yang sudah dikonfigurasi.

| VM | Paket yang dibutuhkan |
| --- | --- |
| Client | `sudo apt-get update && sudo apt-get install -y iproute2 curl` |
| Gateway | `sudo apt-get update && sudo apt-get install -y iproute2 caddy` |
| Monitor | `sudo apt-get update && sudo apt-get install -y iproute2 tcpdump` |

Pastikan `caddy respond --help` tersedia pada Gateway. Hubungkan adapter data ketiga VM ke VMware LAN segment `NetPro-PG-AUX`. Cocokkan MAC adapter dengan hasil `ip -br link` di setiap VM sebelum menjalankan perintah. Client memakai `172.26.247.11/24`, Gateway `172.26.247.12/24`, dan NIC monitor tidak diberi IPv4. Pertahankan adapter manajemen dan default route tersendiri.

Ikuti [profil direct bridge](direct-bridge-lab.md) untuk mencoba listener sementara pada port `18080`, atau pasang profil systemd bila perlu bertahan setelah boot. Trafik asli berjalan langsung antara Client dan Caddy. Virtual TAP berada di luar jalur ini. Pemeriksaan salinan paket di monitor hanya menggunakan trafik HTTP yang dibuat untuk lab.

## 3. Verifikasi jalur langsung

1. Pada Client, jalankan `ip -4 route get 172.26.247.12 from 172.26.247.11`. Hasil yang diterima menunjukkan adapter data dan tujuan langsung.
2. Mulai perintah `tcpdump` sesuai profil pada Policy Server monitor. Jalankan perintah `curl` pada Client dan pastikan respons `HTTP 200`.
3. Simpan log yang menunjukkan paket Client → Gateway dan Gateway → Client. Labeli verifikasi ini sebagai forwarding dan pemantauan pasif.
4. Untuk profil systemd, jalankan `systemctl is-enabled netpro-direct-bridge-lab` dan `systemctl is-active netpro-direct-bridge-lab` pada ketiga VM. Ulangi pemeriksaan setelah reboot terjadwal.

## 4. Siapkan layanan untuk demo dashboard

| Komponen | Prasyarat untuk operator | Tanda siap |
| --- | --- | --- |
| Management | nginx, backend API, PostgreSQL, Kafka, akun operator | Login berhasil, `/api` memberi respons melalui host dashboard, grafik bisa mengambil data |
| NPB | Paket layanan lab dan konfigurasi adapter yang disetujui | Perangkat terdaftar dan data terbaru tampil di Packet Broker |
| Policy Server | Paket layanan lab, Kafka, dan penyimpanan policy lokal | Layanan aktif, sinkronisasi siap, statistik tersedia pada Policy Server |
| Zabbix | Receiver Net-SNMP dan konfigurasi pemantauan pada lingkungan yang mendukung | Event yang diharapkan muncul dalam riwayat Zabbix |

[Paket deployment](deployment-uas.md) menyediakan backend dan dashboard Management, skema database awal, serta binary dan contoh konfigurasi NPB. Bundle Policy Server dan uji instalasi sistem lengkap dari VM kosong masih terbuka.

## 5. Build dan pasang dashboard

Dari root repo pada PowerShell:

```powershell
Set-Location lab/Implementation/recovered-theses/frontend-candidate
npm ci
$env:REACT_APP_BASE_URL = '/api'
npm run build
```

Simpan hasil `build/` sebagai rilis terpisah. Di nginx yang sudah mengarah ke backend, arahkan root frontend ke direktori rilis tersebut dan pertahankan proxy same-origin `/api`. Jalankan `sudo nginx -t` sebelum reload dan simpan direktori rilis sebelumnya. Instalasi Management dari VM kosong memakai [aset dashboard yang dibekukan](deployment-uas.md#management-pada-host-linux-baru).

Buka dashboard melalui nama host HTTPS. Pastikan login, Overview, Packet Broker, Policy Server, Blocklist, CSV imports, dan Enforcement dapat dibuka. Cek grafik dengan rentang waktu yang sesuai dan gunakan [manual operator](user-guide.md) untuk validasi CSV dan pemeriksaan status. Bila login atau API gagal setelah penggantian build, kembalikan root frontend sebelumnya dan periksa lagi `nginx -t`.

## 6. Pulihkan profil lab bila perlu

Hentikan listener/capture sementara dengan Ctrl+C. Untuk profil terpasang, gunakan `sudo systemctl disable --now netpro-direct-bridge-lab` pada tiga VM. Perintah itu menghentikan listener dan melepas IPv4 yang dipasang oleh profil. Periksa default route manajemen sebelum mengubah kembali adapter VMware.
