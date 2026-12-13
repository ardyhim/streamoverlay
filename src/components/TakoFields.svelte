<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'
  import { TAKO_SONG } from '../lib/themes.ts'

  const isSong = $derived(builder.file === TAKO_SONG)
</script>

<p class="tako-intro">
  Preview overlay Tako memakai data dummy. Placeholder <code>&#123;&#123;...&#125;&#125;</code>
  diganti otomatis saat render, jadi tidak perlu copy ke dashboard Tako.
</p>

<div class="tako-group" hidden={isSong}>
  <div class="field span-2">
    <label for="t-name">Gifter name</label>
    <input id="t-name" type="text" autocomplete="off" bind:value={builder.tako.name} />
  </div>
  <div class="field">
    <label for="t-amount">Nominal</label>
    <input id="t-amount" type="text" autocomplete="off" bind:value={builder.tako.amount} />
  </div>
  <div class="field">
    <label for="t-duration">Durasi media (detik)</label>
    <input id="t-duration" type="number" min="0" step="1" bind:value={builder.tako.duration} />
  </div>
  <div class="field span-full">
    <label for="t-message">Pesan</label>
    <input id="t-message" type="text" autocomplete="off" bind:value={builder.tako.message} />
  </div>
</div>

<div class="tako-group" hidden={!isSong}>
  <div class="field span-2">
    <label for="t-song-title">Judul lagu</label>
    <input id="t-song-title" type="text" autocomplete="off" bind:value={builder.tako.songTitle} />
  </div>
  <div class="field span-2">
    <label for="t-song-artist">Artis</label>
    <input id="t-song-artist" type="text" autocomplete="off" bind:value={builder.tako.songArtist} />
  </div>
  <div class="field span-2">
    <label for="t-song-requester">Requester</label>
    <input
      id="t-song-requester"
      type="text"
      autocomplete="off"
      bind:value={builder.tako.songRequester}
    />
  </div>
  <div class="field">
    <label for="t-song-duration">Durasi lagu (detik)</label>
    <input
      id="t-song-duration"
      type="number"
      min="1"
      step="1"
      bind:value={builder.tako.songDuration}
    />
  </div>
  <div class="field">
    <label for="t-song-progress">Progress (%)</label>
    <input
      id="t-song-progress"
      type="number"
      min="0"
      max="100"
      step="1"
      bind:value={builder.tako.songProgress}
    />
  </div>
</div>
