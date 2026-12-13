<script lang="ts">
  import { builder, absoluteUrl } from '../lib/builder-state.svelte.ts'
  import { clampBox } from '../lib/canvas.ts'
  import { sceneUrl } from '../lib/url.ts'
  import PreviewStage from './PreviewStage.svelte'
  import ParamsFields from './ParamsFields.svelte'
  import TakoFields from './TakoFields.svelte'
  import ChatFields from './ChatFields.svelte'
  import CanvasWorkspace from './CanvasWorkspace.svelte'

  const showParams = $derived(
    builder.mode === 'scene' ||
      (builder.mode === 'canvas' && builder.selectedKind === 'scene')
  )
  const showTako = $derived(
    builder.mode === 'tako' ||
      (builder.mode === 'canvas' && builder.selectedKind === 'tako')
  )
  const showChat = $derived(builder.mode === 'chat')
  const showCanvas = $derived(builder.mode === 'canvas')
  const showPresets = $derived(
    builder.mode !== 'tako' && builder.mode !== 'chat' && builder.mode !== 'canvas'
  )
  const showHint = $derived(builder.mode !== 'tako' && builder.mode !== 'chat')

  const presets = [
    { key: 'countdown', label: 'Countdown + sosial' },
    { key: 'cutout', label: 'Chat cutout' },
    { key: 'youtube', label: 'YouTube chat + crop' },
    { key: 'outtro', label: 'Ending gelap' },
    { key: 'tako', label: 'Tako alert (dummy)' }
  ]

  $effect(() => {
    const mode = builder.mode
    const theme = builder.themeId
    const file = builder.file
    const selected = builder.selectedId
    void mode
    void theme
    void file
    void selected
    if (!file) return
    builder.ensureSupport()
  })

  $effect(() => {
    if (builder.mode !== 'tako') return
    const theme = builder.themeId
    const file = builder.file
    void theme
    void file
    if (!file) return
    builder.loadTakoTemplate()
  })

  $effect(() => {
    if (builder.mode !== 'tako') return
    const template = builder.takoTemplate
    const theme = builder.themeId
    const raw = { ...builder.tako }
    void raw
    if (!template) return
    const timer = setTimeout(() => builder.renderTakoHtml(template, theme), 300)
    return () => clearTimeout(timer)
  })

  $effect(() => {
    if (builder.mode !== 'chat') return
    const theme = builder.themeId
    const file = builder.file
    void theme
    void file
    builder.loadChatPreview()
  })

  $effect(() => {
    const onKeydown = (event: KeyboardEvent) => {
      if (builder.mode !== 'canvas') return
      const tag = (event.target as HTMLElement | null)?.tagName ?? ''
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      const source = builder.selectedSource

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        if (!source) return
        event.preventDefault()
        builder.duplicateSource(source.id)
        return
      }
      if (event.key === 'Delete') {
        if (!source) return
        event.preventDefault()
        builder.removeSource(source.id)
        return
      }
      if (!source || source.locked) return

      const step = event.shiftKey ? 10 : 1
      let dx = 0
      let dy = 0
      if (event.key === 'ArrowLeft') dx = -step
      else if (event.key === 'ArrowRight') dx = step
      else if (event.key === 'ArrowUp') dy = -step
      else if (event.key === 'ArrowDown') dy = step
      else return

      event.preventDefault()
      const box = clampBox(
        { x: source.x + dx, y: source.y + dy, w: source.w, h: source.h },
        builder.model
      )
      source.x = box.x
      source.y = box.y
      builder.save()
    }
    window.addEventListener('keydown', onKeydown)
    return () => window.removeEventListener('keydown', onKeydown)
  })

  function modeChange(event: Event) {
    builder.setMode((event.currentTarget as HTMLSelectElement).value as typeof builder.mode)
  }

  function folderChange(event: Event) {
    builder.setScene((event.currentTarget as HTMLSelectElement).value, '')
  }

  function sceneChange(event: Event) {
    builder.setScene(builder.themeId, (event.currentTarget as HTMLSelectElement).value)
  }

  function fallbackCopy(text: string): boolean {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-10rem'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    area.remove()
    return ok
  }

  async function copy() {
    const text = await builder.copyValue()
    if (!text) {
      builder.flashCopy('Belum siap')
      return
    }
    try {
      await navigator.clipboard.writeText(text)
      builder.flashCopy('Copied!')
    } catch {
      builder.flashCopy(fallbackCopy(text) ? 'Copied!' : 'Select manual')
    }
  }

  async function openTab(event: MouseEvent) {
    event.preventDefault()
    const direct =
      builder.mode === 'scene' ||
      (builder.mode === 'canvas' && builder.selectedSource?.kind === 'scene')
    if (direct) {
      const source = builder.selectedSource
      const href =
        builder.mode === 'scene'
          ? absoluteUrl(builder.scenePreviewUrl)
          : source
            ? absoluteUrl(sceneUrl(source.theme, source.file, source.values))
            : ''
      if (href) window.open(href, '_blank', 'noopener')
      return
    }
    const href = await builder.openTarget()
    if (href) window.open(href, '_blank', 'noopener')
  }
</script>

<section class="builder">
  <div class="builder-bar">
    <div class="pickers">
      <label class="picker">
        <span>Mode</span>
        <select id="b-mode" value={builder.mode} onchange={modeChange}>
          <option value="scene">Scene overlay</option>
          <option value="canvas">Canvas (OBS)</option>
          <option value="tako">Tako overlay (dummy)</option>
          <option value="chat">YouTube live chat (CSS)</option>
        </select>
      </label>
      <label class="picker">
        <span>Tema / folder</span>
        <select id="b-folder" value={builder.themeId} onchange={folderChange}>
          {#each builder.folderOptions as theme (theme.id)}
            <option value={theme.id}>{theme.id}/</option>
          {/each}
        </select>
      </label>
      <label class="picker">
        <span>Scene</span>
        <select
          id="b-scene"
          value={builder.file}
          onchange={sceneChange}
          disabled={!builder.sceneOptions.length}
        >
          {#each builder.sceneOptions as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </select>
      </label>
    </div>
    <div class="builder-actions">
      <button class="btn" type="button" id="btn-refresh" onclick={() => builder.refresh()}>
        Refresh
      </button>
      <a
        class="btn"
        id="btn-open"
        href={builder.mode === 'scene' ? absoluteUrl(builder.scenePreviewUrl) : '#'}
        target="_blank"
        rel="noopener"
        onclick={openTab}
      >
        Buka tab
      </a>
      <button class="btn btn--primary" type="button" id="btn-copy" onclick={copy}>
        {builder.copyFlash || builder.copyLabel}
      </button>
    </div>
  </div>

  <PreviewStage />

  <div class="url-out">
    <code id="builder-url">{builder.urlText}</code>
  </div>

  <p class="builder-note" id="builder-note">{builder.noteText}</p>
  <p class="builder-warn" id="builder-warn" hidden={builder.supportWarning.hidden}>
    {builder.supportWarning.text}
  </p>

  <div
    class="fields"
    hidden={!showParams}
    oninput={() => builder.valuesChanged()}
    onchange={() => builder.valuesChanged()}
  >
    <ParamsFields />
  </div>

  <div
    class="tako-fields"
    id="tako-fields"
    hidden={!showTako}
    oninput={() => builder.takoChanged()}
    onchange={() => builder.takoChanged()}
  >
    <TakoFields />
  </div>

  <div class="tako-fields" id="chat-fields" hidden={!showChat}>
    <ChatFields />
  </div>

  {#if showCanvas}
    <CanvasWorkspace />
  {/if}

  {#if showPresets}
    <div class="preset-row">
      <span class="preset-label">Preset</span>
      {#each presets as preset (preset.key)}
        <button
          class="btn"
          type="button"
          data-preset={preset.key}
          onclick={() => builder.applyPreset(preset.key)}
        >
          {preset.label}
        </button>
      {/each}
    </div>
  {/if}

  {#if showHint}
    <p class="builder-hint">
      <code>chatId</code> = video ID saja &middot; <code>chatCrop</code> hanya untuk iframe &middot;
      <code>chatBg=transparent</code> hanya untuk mode <code>box</code> &middot;
      <code>minus</code> dalam menit, boleh desimal; kosong/<code>0</code> menyembunyikan countdown &middot;
      <code>media</code> = gambar, video, atau URL YouTube (sumber canvas harus CORS) &middot;
      <code>mediaAudio=1</code> menyalakan audio video/embed (default mute).
    </p>
  {/if}
</section>
