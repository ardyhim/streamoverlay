<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'

  const unsupported = (key: Parameters<typeof builder.isUnsupported>[0]) =>
    builder.isUnsupported(key)
</script>

<div class="field" class:is-unsupported={unsupported('streamer')}>
  <label for="p-streamer">streamer</label>
  <input
    id="p-streamer"
    type="text"
    placeholder="@BITMAP_STUDIO"
    autocomplete="off"
    bind:value={builder.values.streamer}
    title={unsupported('streamer') ? "Overlay ini tidak membaca parameter streamer." : ''}
  />
</div>
<div class="field span-2" class:is-unsupported={unsupported('title')}>
  <label for="p-title">title</label>
  <input
    id="p-title"
    type="text"
    placeholder={builder.sceneMeta ? builder.sceneMeta.label.toUpperCase() : 'TITLE'}
    autocomplete="off"
    bind:value={builder.values.title}
    title={unsupported('title') ? "Overlay ini tidak membaca parameter title." : ''}
  />
</div>
<div class="field" class:is-unsupported={unsupported('minus')}>
  <label for="p-minus">minus</label>
  <input
    id="p-minus"
    type="number"
    min="0"
    step="0.5"
    inputmode="decimal"
    placeholder="0"
    bind:value={builder.values.minus}
    title={unsupported('minus') ? "Overlay ini tidak membaca parameter minus." : ''}
  />
</div>

<div class="field" class:is-unsupported={unsupported('ig')}>
  <label for="p-ig">ig</label>
  <input
    id="p-ig"
    type="text"
    placeholder="handle"
    autocomplete="off"
    bind:value={builder.values.ig}
    title={unsupported('ig') ? "Overlay ini tidak membaca parameter ig." : ''}
  />
</div>
<div class="field" class:is-unsupported={unsupported('tt')}>
  <label for="p-tt">tt</label>
  <input
    id="p-tt"
    type="text"
    placeholder="handle"
    autocomplete="off"
    bind:value={builder.values.tt}
    title={unsupported('tt') ? "Overlay ini tidak membaca parameter tt." : ''}
  />
</div>
<div class="field" class:is-unsupported={unsupported('yt')}>
  <label for="p-yt">yt</label>
  <input
    id="p-yt"
    type="text"
    placeholder="handle"
    autocomplete="off"
    bind:value={builder.values.yt}
    title={unsupported('yt') ? "Overlay ini tidak membaca parameter yt." : ''}
  />
</div>
<div class="field" class:is-unsupported={unsupported('media')}>
  <label for="p-media">media</label>
  <input
    id="p-media"
    type="text"
    placeholder="URL gambar/video/YouTube"
    autocomplete="off"
    bind:value={builder.values.media}
    title={unsupported('media') ? "Overlay ini tidak membaca parameter media." : ''}
  />
</div>
<div class="field" class:is-unsupported={unsupported('mediaAudio')}>
  <label for="p-mediaaudio">mediaAudio</label>
  <select
    id="p-mediaaudio"
    bind:value={builder.values.mediaAudio}
    title={unsupported('mediaAudio') ? 'Overlay ini tidak membaca parameter mediaAudio.' : ''}
  >
    <option value="">muted (default)</option>
    <option value="1">1 — audio on</option>
  </select>
</div>

<div class="field" class:is-unsupported={unsupported('theme')}>
  <label for="p-theme">theme</label>
  <select
    id="p-theme"
    bind:value={builder.values.theme}
    title={unsupported('theme') ? 'Overlay ini tidak membaca parameter theme.' : ''}
  >
    {#each builder.paletteOptions as palette, index (palette)}
      <option value={index === 0 ? '' : palette}>
        {index === 0
          ? palette + ' (default)'
          : palette === 'all'
            ? 'all (auto-cycle)'
            : palette}
      </option>
    {/each}
  </select>
</div>
<div class="field" class:is-unsupported={unsupported('bg')}>
  <label for="p-bg">bg</label>
  <select
    id="p-bg"
    bind:value={builder.values.bg}
    title={unsupported('bg') ? 'Overlay ini tidak membaca parameter bg.' : ''}
  >
    <option value="">default</option>
    <option value="transparent">transparent</option>
  </select>
</div>
<div class="field" class:is-unsupported={unsupported('chat')}>
  <label for="p-chat">chat</label>
  <select
    id="p-chat"
    bind:value={builder.values.chat}
    title={unsupported('chat') ? 'Overlay ini tidak membaca parameter chat.' : ''}
  >
    <option value="">auto</option>
    <option value="box">box</option>
    <option value="off">off</option>
  </select>
</div>
<div class="field" class:is-unsupported={unsupported('chatBg')}>
  <label for="p-chatbg">chatBg</label>
  <select
    id="p-chatbg"
    bind:value={builder.values.chatBg}
    title={unsupported('chatBg') ? 'Overlay ini tidak membaca parameter chatBg.' : ''}
  >
    <option value="">ikut theme</option>
    <option value="light">light</option>
    <option value="dark">dark</option>
    <option value="transparent">transparent</option>
  </select>
</div>

<div class="field span-2" class:is-unsupported={unsupported('chatId')}>
  <label for="p-chatid">chatId</label>
  <input
    id="p-chatid"
    type="text"
    placeholder="VIDEO_ID (bukan URL)"
    autocomplete="off"
    bind:value={builder.values.chatId}
    title={unsupported('chatId') ? 'Overlay ini tidak membaca parameter chatId.' : ''}
  />
</div>
<div class="field" class:is-unsupported={unsupported('chatCrop')}>
  <label for="p-chatcrop">chatCrop</label>
  <select
    id="p-chatcrop"
    bind:value={builder.values.chatCrop}
    title={unsupported('chatCrop') ? 'Overlay ini tidak membaca parameter chatCrop.' : ''}
  >
    <option value="">off</option>
    <option value="1">1</option>
    <option value="2">2</option>
    <option value="3">3</option>
  </select>
</div>
