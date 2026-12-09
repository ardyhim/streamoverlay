# Panduan Overlay

Dokumen ini untuk **memakai overlay** di OBS/Tako dan memahami parameter URL-nya.
Untuk aturan teknis saat membuat atau mengubah file overlay, lihat
[`SCENE.md`](SCENE.md). Untuk mengembangkan builder/galeri, lihat
[`BUILDER.md`](BUILDER.md).

## Galeri

https://ardyhim.github.io/streamoverlay/

Sebagian overlay Tako tidak di-preview di galeri karena file-nya masih berisi placeholder
`{{...}}` yang hanya diisi oleh Tako. Overlay **Alert** dan **Song Share** bisa dicoba lewat
mode **Tako overlay (dummy)** di galeri: placeholder diganti data contoh pada kanvas
800&times;800. Overlay Tako lain (misalnya Milestone) tetap perlu di-copy ke dashboard Tako.

Kartu **Live Chat** di galeri membuka mode **YouTube live chat (CSS)**: stylesheet tema
ditempel ke markup live chat tiruan (regular, member, moderator, owner, Super Chat, dan
notifikasi membership) pada kanvas 420&times;760, sehingga tampilan CSS bisa dicek tanpa
membuka OBS. Tombol **Copy CSS** menyalin isi stylesheet untuk dirapel ke kolom Custom CSS.

Di **Params builder**, overlay yang tidak membaca semua parameter baku menampilkan peringatan.
Field yang tidak dipakai ditandai garis putus-putus dan labelnya dicoret, jadi terlihat
parameter mana yang aman dihilangkan dari URL.

Mode **Canvas (OBS)** menyusun beberapa source dalam satu scene: klik **+ Overlay**,
**+ Live chat**, atau **+ Tako** lalu pilih tema dan file dari daftar, tanpa perlu mengatur
dropdown tema lebih dulu. Setiap source bisa digeser, diubah ukurannya lewat handle,
dikunci, disembunyikan, diduplikasi, dihapus, dan diatur urutan layer-nya. Kanvas mendukung
16:9 (1920&times;1080) dan 9:16 (1080&times;1920), dengan latar transparan/gelap/terang atau
gambar contoh. Susunan source disimpan di `localStorage` browser.

Tombol **Export OBS** mengunduh *scene collection* JSON yang bisa langsung diimpor lewat
**Scene Collection → Import** di OBS. Setiap source menjadi browser source dengan posisi,
ukuran, urutan layer, visibilitas, dan status kunci yang sama seperti kanvas:

- Overlay scene memakai URL absolut dengan parameter yang sedang aktif.
- Live chat memakai URL YouTube `live_chat` dan stylesheet tema di kolom Custom CSS; isi
  `chatId` lewat panel source chat sebelum export.
- Tako tetap browser source biasa, memakai URL placeholder
  `https://tako.id/overlay/...?overlay_key=ISI_OVERLAY_KEY`. Ganti `ISI_OVERLAY_KEY`
  dengan overlay key dari dashboard Tako sebelum dipakai live. Data dummy di kanvas hanya
  untuk pratinjau dan tidak ikut diexport.

Untuk kanvas 9:16, ubah dulu **Settings → Video → Base Canvas Resolution** di OBS menjadi
1080&times;1920. Scene collection tidak membawa ukuran kanvas profil, sehingga tanpa
perubahan itu source portrait akan terpotong di kanvas 1920&times;1080.

URL export mengikuti origin halaman builder. Jika builder dibuka lewat `file://`, URL
overlay memakai `https://ardyhim.github.io/streamoverlay/`; jika dibuka lewat server lokal,
jalankan server itu selama OBS memakai source hasil export.

## Parameter URL

Beberapa overlay bisa dikustomisasi lewat query string di URL browser source, misalnya:

```
starting.html?streamer=Jaden&minus=10&bg=transparent
```

Nama parameter baku di bawah ini dipakai di semua scene. Alias lama tetap didukung agar URL
lama tidak rusak, tetapi dokumentasi dan URL baru sebaiknya memakai nama baku. Tidak semua
overlay memakai semua parameter — parameter yang tidak relevan akan diabaikan.

| Parameter | Nilai | Fungsi |
| --- | --- | --- |
| `streamer` | teks | Nama streamer / konten utama |
| `ig` | handle | Username Instagram (awalan `@` opsional) |
| `tt` | handle | Username TikTok (awalan `@` opsional) |
| `yt` | handle | Username/channel YouTube (awalan `@` opsional) |
| `title` | teks | Judul/status scene |
| `theme` | `light`, `dark`, atau varian tema | Tema warna utama scene |
| `bg` | `transparent` | Membuat latar scene transparan |
| `chat` | `box`, `off` | Mode panel chat; iframe aktif otomatis bila `chatId` diisi |
| `chatId` | video ID YouTube | Mengaktifkan embed YouTube Live Chat |
| `chatBg` | `light`, `dark`, `transparent` | Warna background chat atau mode cutout |
| `chatCrop` | `1` | Memotong header/komposer pada iframe chat |
| `media` | URL gambar/video/embed | Media kustom untuk scene yang mendukung |
| `mediaAudio` | `1` | Mengaktifkan audio media video/embed (default muted) |
| `minus` | angka menit | Durasi hitung mundur; kosong/`0` menyembunyikan countdown |

Alias lama yang masih diterima antara lain `name`/`user`, `instagram`, `tiktok`, `youtube`,
`chatMode`/`showChat`, `v`, `img`, dan `minutes`/`min`, serta `seconds`/`sec` di scene yang
mendukungnya. Parameter tambahan di luar tabel hanya berlaku di scene terkait, misalnya
`subtitle`, `status`, `message`, `mode`, `fps`, `badge`, `channel`/`ch`, `cta`/`done`,
`label`/`tape`, `opacity`/`alpha`, `slot`, `cutout`, atau `start=HH:MM` untuk jam mulai.

Nilai teks yang mengandung spasi atau tanda baca sebaiknya di-encode (`%20`, `%2F`, dan
seterusnya). Parameter yang tidak diisi akan memakai nilai default di dalam file.

## Catatan OBS

- Overlay di `public/` berupa HTML mandiri (CSS + JS inline), tanpa build step — cukup dibuka
  di browser atau ditempel ke browser source. Hanya builder galeri yang perlu di-build.
- Stylesheet tambahan (misalnya untuk YouTube live chat) ditempel di tab CSS browser source,
  bukan dibuka sebagai halaman.

### Setup Custom HTML Alert di Tako

1. Buka dashboard Tako → menu **Overlay** → pilih **Alert**.
2. Aktifkan opsi **Custom HTML** pada pengaturan alert (bukan tema bawaan).
3. Copy seluruh isi file alert, dari `<html>` sampai `</html>`, lalu tempel ke kolom HTML
   dan simpan.
4. Atur lebar/tinggi box overlay dan ukuran font di pengaturan overlay. Karena layout memakai
   `rem`, semua elemen ikut menyesuaikan tanpa perlu edit kode.
5. Simpan, lalu copy **URL overlay** yang diberikan Tako.
6. Di OBS: tambah **Browser Source**, tempel URL tadi, dan samakan Width/Height dengan box
   overlay di dashboard.
7. Tes lewat tombol tes di dashboard atau donasi kecil, lalu cek tampilannya di OBS.

Tips saat setup: jangan menambahkan `?demo=1` ke URL yang dipakai OBS (parameter itu hanya
untuk preview contoh), dan setelah mengubah kode di dashboard, simpan ulang lalu refresh
browser source (klik kanan → Refresh) supaya perubahan terbaca.
