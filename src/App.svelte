<script lang="ts">
  import { onMount } from 'svelte'
  import { builder } from './lib/builder-state.svelte.ts'
  import Header from './components/Header.svelte'
  import Builder from './components/Builder.svelte'
  import Gallery from './components/Gallery.svelte'
  import Footer from './components/Footer.svelte'

  onMount(() => builder.init())

  $effect(() => {
    document.body.classList.toggle('is-canvas-mode', builder.mode === 'canvas')
  })
</script>

<div class="wrap">
  <Header />

  <h2>Params Builder</h2>
  <p class="sub builder-intro">
    Pilih mode, tema, dan scene, rakit parameter, lalu lihat hasilnya langsung di preview.
    Mode <strong>Tako overlay (dummy)</strong> mengganti placeholder <code>&#123;&#123;...&#125;&#125;</code>
    dengan data contoh pada kanvas 800&times;800, mode
    <strong>YouTube live chat (CSS)</strong> menempelkan stylesheet chat ke markup live chat
    tiruan, dan mode <strong>Canvas (OBS)</strong> menyusun beberapa source — overlay, live
    chat, Tako — dalam satu scene. Nama parameter mengikuti aturan baku di
    <code>AGENTS.md</code>; parameter yang tidak dipakai sebuah scene akan diabaikan.
  </p>

  <Builder />

  <h2>Gallery</h2>
  <Gallery />

  <div class="note">
    <strong>Catatan:</strong> stylesheet tambahan (misalnya untuk YouTube live chat) dipasang di
    tab CSS browser source, bukan dibuka sebagai halaman. Kartu <strong>Live Chat</strong> membuka
    preview CSS pada markup chat tiruan di mode <strong>YouTube live chat (CSS)</strong>; tombol
    Copy menyalin isi stylesheet-nya.
    Tako Alert dan Song Share bisa di-preview lewat mode <strong>Tako (dummy)</strong> —
    placeholder <code>&#123;&#123;...&#125;&#125;</code> diganti data contoh otomatis, kanvas 800&times;800.
    Milestone tetap harus dicopy ke dashboard Tako karena bergantung pada event Tako.
  </div>

  <Footer />
</div>
