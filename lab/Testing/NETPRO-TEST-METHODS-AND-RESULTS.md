# Metode dan hasil pengujian NetPro

Ringkasan ini mencatat hasil yang relevan untuk deployment enam VM dan demo pameran. Setiap hasil berlaku pada konfigurasi pengujiannya.

| Bagian | Metode | Hasil |
| --- | --- | --- |
| Startup dan dashboard | Nyalakan kembali enam VM, cek halaman dashboard, API NPB, dan sinkronisasi policy. | Keenam VM kembali aktif setelah pemulihan startup. Halaman dashboard dan API NPB memberi HTTP 200. Pada percobaan awal, NPB melewati batas tunggu dan API sempat memberi 502 sebelum siap. |
| Browser demo lokal | Buka dua hostname Caddy pada IP yang sama dari Windows melalui Client VM dengan HTTPS/TCP. | `mysite.local` dan `allowed.netpro.test` berhasil dirender. QUIC Beta dan Gateway Firewall terverifikasi OFF setelah reboot Virtual TAP. |
| Forwarding dan observasi langsung | Hubungkan Client, Caddy, dan NIC monitor Policy Server ke satu segmen VMware. Bandingkan capture Caddy dengan port monitor. | 10/10 request HTTP/3 mendapat HTTP 200. Policy Server melihat 82 paket unicast ke Caddy dan 67 paket balik, cocok dengan capture Caddy. Jalur ini melewati segmen langsung tanpa VM Virtual TAP atau NPB. |
| Beban HTTP/3 di segmen langsung | Koneksi baru per request selama 30 detik, target 100 request/detik. | 2.833/2.833 respons HTTP 200 dengan laju aktual 94,4 request/detik. Cakupan uji ini adalah forwarding dan observasi pasif. |
| Impor CSV dan regresi TLS | Validasi sampel pameran secara lokal. Pada uji integrasi terpisah, cocokkan policy yang terbit dan jalankan regresi TLS empat fase. | Sampel menghasilkan 2 valid unik, 1 duplikat, dan 1 invalid. Uji integrasi sebelumnya memverifikasi 1.001 policy dan 80/80 observasi TLS sesuai ekspektasi. |
| Cache dan monitoring | Bandingkan hasil pencarian policy dengan SQLite. Periksa event per-domain di Net-SNMP dan Zabbix. | Cache adaptasi cocok dengan SQLite pada workload yang diuji. Event TLS tercatat di SNMP dan Zabbix. Fungsi per-domain dan konfigurasi Zabbix yang direkonstruksi dijelaskan pada laporan integrasi. |

Detail CSV, TLS, cache, dan SNMP ada di [hasil integrasi](../Implementation/recovered-theses/INTEGRATION-RESULTS-2026-11-07.md). Uji [Virtual TAP](../../docs/virtual-tap-validation.md) mencakup forwarding ketika port monitor dinonaktifkan sementara. Untuk uji fisik, gunakan [panduan router](../../docs/physical-router-lab.md).

Rehearsal pameran masih membutuhkan satu putaran terautentikasi dari dashboard ke hasil browser dan satu putaran dengan internet laptop benar-benar terputus. QUIC Beta bersifat opsional. Uji segmen langsung belum memverifikasi pemblokiran QUIC.
