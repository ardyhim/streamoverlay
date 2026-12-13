<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'
  import type { Box } from '../lib/canvas.ts'

  function updateBox(key: keyof Box, event: Event) {
    const value = Number.parseFloat((event.currentTarget as HTMLInputElement).value)
    if (Number.isFinite(value)) builder.setChatBox({ [key]: value })
  }

  function setBackdrop(event: Event) {
    builder.chatBackdrop = (event.currentTarget as HTMLSelectElement).value
  }
</script>

<p class="tako-intro">
  Stylesheet live chat ditempel ke markup YouTube tiruan — regular, member, moderator,
  owner, Super Chat, dan notifikasi membership — supaya tampilannya bisa dicek tanpa OBS.
  Pilih latar streaming, lalu geser kotak chat atau tarik handle sudut untuk mengatur
  posisi dan ukuran seperti di kanvas OBS (1920×1080).
</p>
<div class="field">
  <label for="c-backdrop">Latar preview</label>
  <select id="c-backdrop" value={builder.chatBackdrop} onchange={setBackdrop}>
    <option value="">transparan</option>
    <option value="dark">gelap</option>
    <option value="light">terang</option>
    <option value="bg1">background 1</option>
    <option value="bg2">background 2</option>
  </select>
</div>
<div class="field">
  <label for="c-chatid">chatId (chat asli)</label>
  <input id="c-chatid" type="text" autocomplete="off" bind:value={builder.chatId} />
</div>
<div class="field">
  <span class="field-spacer" aria-hidden="true">&nbsp;</span>
  <a class="btn" id="c-live" href={builder.chatLiveUrl} target="_blank" rel="noopener">Chat asli ↗</a>
</div>
<div class="tako-group">
  <div class="field">
    <label for="c-x">X</label>
    <input
      id="c-x"
      type="number"
      min="0"
      step="10"
      autocomplete="off"
      value={builder.chatBox.x}
      oninput={(event) => updateBox('x', event)}
      onchange={(event) => updateBox('x', event)}
    />
  </div>
  <div class="field">
    <label for="c-y">Y</label>
    <input
      id="c-y"
      type="number"
      min="0"
      step="10"
      autocomplete="off"
      value={builder.chatBox.y}
      oninput={(event) => updateBox('y', event)}
      onchange={(event) => updateBox('y', event)}
    />
  </div>
  <div class="field">
    <label for="c-w">Lebar</label>
    <input
      id="c-w"
      type="number"
      min="160"
      step="10"
      autocomplete="off"
      value={builder.chatBox.w}
      oninput={(event) => updateBox('w', event)}
      onchange={(event) => updateBox('w', event)}
    />
  </div>
  <div class="field">
    <label for="c-h">Tinggi</label>
    <input
      id="c-h"
      type="number"
      min="160"
      step="10"
      autocomplete="off"
      value={builder.chatBox.h}
      oninput={(event) => updateBox('h', event)}
      onchange={(event) => updateBox('h', event)}
    />
  </div>
  <div class="field span-full">
    <span class="field-spacer" aria-hidden="true">&nbsp;</span>
    <button class="btn" type="button" id="c-reset" onclick={() => builder.resetChatBox()}>
      Reset posisi chat
    </button>
  </div>
</div>
