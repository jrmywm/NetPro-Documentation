# Status executable dan konfigurasi VM

Dokumen ini membedakan file executable yang sudah tersedia di repo dari layanan yang hanya ada di VM referensi. Bootstrap di branch `main` ditujukan untuk VM baru. VM yang sudah memuat instalasi NetPro lama harus diperiksa dan dimigrasikan dengan prosedur tersendiri.

## Inventaris

| VM / komponen | Executable atau paket di repo | Status pemasangan |
| --- | --- | --- |
| Management | Dashboard statis dan source backend dibangun lewat Docker Compose; PostgreSQL dan Kafka memakai image yang dipin | Installer tersedia. Secret, sertifikat, dan volume database dibuat lokal saat konfigurasi baru |
| NPB | [`deployment/npb/artifacts/netpro-npb`](../deployment/npb/artifacts/netpro-npb), SHA-256 `977736f0989f396a9401c8fe3e487271bf1f978dc778c10b1d88e590b9bae46f` | Binary x86_64 untuk Ubuntu 20.04/DPDK 22.11.2 tersedia. Installer menaruh binary dan template; ID, alamat API, NIC, serta core tetap harus disetel per VM sebelum service diaktifkan |
| Client | `curl` dan profil systemd `.247` | Dipasang dari paket Ubuntu dan installer profil repo |
| Gateway/Caddy | Caddy dan profil systemd `.247` | Caddy dipasang dari repo Ubuntu; endpoint demo dipasang oleh installer |
| Monitor pasif | `tcpdump` dan profil systemd `.247` | Dipasang dari paket Ubuntu; NIC monitor perlu dicocokkan dengan MAC VMware |
| Policy Server | Tidak ada binary di repo publik | Binary aktif ada pada VM referensi, tetapi belum menjadi paket instalasi untuk VM bersih |

## Policy Server referensi

Pada pemeriksaan read-only 2 Desember 2026, service `netpro-policy` aktif di Policy Server VM. Binary yang sedang berjalan ialah `/usr/local/libexec/netpro-policy-browser-quic` dengan SHA-256:

```text
d75660aa33ebfe57b9412f384e682ccdff904fa4be32537fec4f69be4e2167a9
```

Source snapshot yang hash build-nya cocok tercatat di [manifest sumber browser](../lab/Implementation/thesis-stack/browser-deployed-source/policy/SOURCE-MANIFEST.json). Program tersebut mengirim TCP RST dan QUIC CONNECTION_CLOSE pada jalur enforcement. Karena itu binary aktif belum disertakan sebagai executable publik yang siap dipasang. Jangan anggap berkas source snapshot atau checksum sebagai paket instalasi.

Manifest `uas-final` sengaja mencatat `artifact: null` untuk Policy Server. Ini belum berarti fungsi tersebut hilang dari VM aktif; artinya clone repo tidak cukup untuk membangun VM Policy Server baru dengan executable yang sama. Paket baru juga memerlukan konfigurasi DPDK/PCI, adapter dan service yang cocok, serta keadaan policy lokal. Jangan menyalin database atau menjalankan binary lama dengan adapter milik host lain tanpa pemeriksaan.

## VM yang sudah dikonfigurasi sebelumnya

Bootstrap menolak beberapa berkas dan service NetPro lama yang dikenalnya. Pengaman itu membantu mencegah instalasi baru menimpa konfigurasi, tetapi bukan pemeriksaan kompatibilitas menyeluruh. Nama interface, MAC/PCI adapter, versi DPDK, IP, unit systemd, database, aturan policy, dan versi source bisa berbeda setelah dua bulan. Snapshot VM, inventaris peran dan alamat, lalu tinjau perubahan pada clone sebelum migrasi. Panduan perintah per VM ada di [quickstart](vm-quickstart.md).

## Kapan pemasangan semua VM bisa disebut siap

- Management, Client, Gateway, monitor pasif dan NPB dapat disiapkan dari artefak repo dengan pengaturan khusus host.
- Instalasi Policy Server baru belum siap dari repo publik karena binary aktif tidak dibundel.
- Uji pada VM/PC bersih dan pencocokan konfigurasi terhadap VM lama masih harus dilakukan sebelum menyatakan seluruh topologi siap direplikasi.
