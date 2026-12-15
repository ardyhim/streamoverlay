<script lang="ts">
  import { tick } from 'svelte'
  import { builder } from '../lib/builder-state.svelte.ts'
  import { kindLabel, type PickerOption } from '../lib/themes.ts'
  import type { Box, CropKey, SourceKind, SourceOptionKey } from '../lib/canvas.ts'

  let pickerKind = $state<SourceKind | null>(null)
  let pickerOptions = $state<PickerOption[]>([])
  let pickerPreferred = $state('')
  let pickerQuery = $state('')
  let pickerTheme = $state('')
  let pickerEl = $state<HTMLDivElement | null>(null)
  let existingOpen = $state(false)
  let existingQuery = $state('')

  const activeScene = $derived(builder.activeCanvasScene)
  const referenceSources = $derived(builder.referenceSources)
  const activeIndex = $derived(
    builder.scenes.findIndex((scene) => scene.id === builder.activeSceneId)
  )
  const selected = $derived(builder.selectedSource)
  const pickerKinds: Array<{ kind: SourceKind; label: string }> = [
    { kind: 'scene', label: 'Overlay' },
    { kind: 'chat', label: 'Live chat' },
    { kind: 'tako', label: 'Tako' }
  ]

  const pickerSearching = $derived(pickerQuery.trim().length > 0)

  const pickerMatches = $derived.by(() => {
    const query = pickerQuery.trim().toLowerCase()
    if (!query) return pickerOptions
    return pickerOptions.filter((option) =>
      [option.theme, option.file, option.label, option.desc]
        .join(' ')
        .toLowerCase()
        .includes(query)
    )
  })

  const pickerGroups = $derived.by(() => {
    const groups: Array<{ theme: string; items: PickerOption[] }> = []
    for (const option of pickerMatches) {
      const last = groups[groups.length - 1]
      if (!last || last.theme !== option.theme) {
        groups.push({ theme: option.theme, items: [option] })
      } else {
        last.items.push(option)
      }
    }
    return groups
  })

  const pickerThemeId = $derived(
    pickerGroups.some((group) => group.theme === pickerTheme)
      ? pickerTheme
      : pickerGroups[0]?.theme ?? ''
  )

  const pickerThemeFiles = $derived(
    pickerGroups.find((group) => group.theme === pickerThemeId)?.items ?? []
  )

  /** Saat mencari, hasil ditampilkan lintas tema; tanpa kata kunci, per tema. */
  const pickerFiles = $derived(pickerSearching ? pickerMatches : pickerThemeFiles)

  const existingFiltered = $derived.by(() => {
    const query = existingQuery.trim().toLowerCase()
    if (!query) return referenceSources
    return referenceSources.filter((entry) =>
      [entry.label, entry.kind, entry.theme, entry.file, ...entry.sceneNames]
        .join(' ')
        .toLowerCase()
        .includes(query)
    )
  })

  function closePicker() {
    pickerKind = null
    pickerOptions = []
    pickerQuery = ''
    pickerTheme = ''
  }

  async function openPicker(kind: SourceKind, toggle = true) {
    existingOpen = false
    if (toggle && pickerKind === kind) {
      closePicker()
      return
    }
    const options = builder.pickerOptions(kind)
    if (!options.length) {
      closePicker()
      return
    }
    const preferred = builder.selectedSource?.theme ?? builder.themeId
    pickerOptions = options
    pickerPreferred = preferred
    pickerTheme = options.some((option) => option.theme === preferred)
      ? preferred
      : options[0].theme
    pickerQuery = ''
    pickerKind = kind

    await tick()
    pickerEl?.querySelector<HTMLInputElement>('.cv-picker-search input')?.focus()
  }

  function choose(option: PickerOption) {
    const kind = pickerKind
    closePicker()
    if (kind) builder.addSource(kind, { theme: option.theme, file: option.file })
  }

  function switchPickerKind(kind: SourceKind) {
    if (pickerKind !== kind) void openPicker(kind, false)
  }

  async function toggleExisting() {
    closePicker()
    existingOpen = !existingOpen
    existingQuery = ''
    if (!existingOpen) return
    await tick()
    document
      .querySelector<HTMLInputElement>('#cv-existing-picker .cv-picker-search input')
      ?.focus()
  }

  function chooseExisting(sourceId: string) {
    existingOpen = false
    builder.referenceSource(sourceId)
  }

  function pickerKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      closePicker()
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const items = Array.from(
      pickerEl?.querySelectorAll<HTMLButtonElement>('.cv-picker-item') ?? []
    )
    if (!items.length) return
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    event.preventDefault()
    if (index === -1) {
      items[event.key === 'ArrowDown' ? 0 : items.length - 1]?.focus()
      return
    }
    const next =
      event.key === 'ArrowDown'
        ? Math.min(items.length - 1, index + 1)
        : Math.max(0, index - 1)
    items[next]?.focus()
  }

  $effect(() => {
    if (!pickerKind) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (pickerEl?.contains(target as Node)) return
      if (target?.closest?.('[data-cv-add]')) return
      closePicker()
    }
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePicker()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeydown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeydown)
    }
  })

  $effect(() => {
    if (!existingOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.('#cv-existing-picker')) return
      if (target?.closest?.('[data-cv-existing]')) return
      existingOpen = false
    }
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') existingOpen = false
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeydown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeydown)
    }
  })

  function renameSceneInput(event: Event) {
    builder.renameScene((event.currentTarget as HTMLInputElement).value)
  }

  function renameSceneCommit() {
    builder.commitSceneName()
  }

  function renameSceneKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return
    event.preventDefault()
    ;(event.currentTarget as HTMLInputElement).blur()
  }

  function updateBox(key: keyof Box, event: Event) {
    const value = Number.parseFloat((event.currentTarget as HTMLInputElement).value)
    if (Number.isFinite(value)) builder.updateSourceBox(key, value)
  }

  function updateCrop(key: CropKey, event: Event) {
    const value = Number.parseFloat((event.currentTarget as HTMLInputElement).value)
    if (Number.isFinite(value)) builder.setSourceCrop(key, value)
  }

  function inputValue(event: Event): string {
    return (event.currentTarget as HTMLInputElement | HTMLSelectElement).value
  }

  function ratioChange(event: Event) {
    builder.setOrientation(inputValue(event) === 'portrait' ? 'portrait' : 'landscape')
  }

  function backdropChange(event: Event) {
    builder.setCanvasBackdrop(inputValue(event))
  }

  function visibleChange(event: Event) {
    if (selected) builder.setSourceVisible(selected.id, inputValue(event) === '1')
  }

  function lockedChange(event: Event) {
    if (selected) builder.setSourceLocked(selected.id, inputValue(event) === '1')
  }

  function optionChange(key: SourceOptionKey, event: Event) {
    builder.setSourceOption(key, (event.currentTarget as HTMLInputElement).checked)
  }
</script>

<div class="tako-fields" id="canvas-fields">
  <p class="tako-intro">
    Workspace ini meniru OBS: buat beberapa <strong>scene</strong>, lalu tambahkan
    <strong>Overlay</strong>, <strong>Live chat</strong>, atau <strong>Tako</strong> sebagai
    source di scene aktif. Pindah scene dari panel kiri; source punya visibilitas, kunci
    posisi, urutan layer, dan opsi browser source sendiri. Pakai <strong>+ Existing</strong>
    untuk memakai source yang sama di scene lain: URL, opsi audio, dan pengaturannya
    dibagi, sedangkan posisi/crop tetap per scene. Geser atau tarik handle di kanvas untuk
    mengatur posisi/ukuran, tahan <kbd>Alt</kbd> lalu tarik handle tepi untuk crop seperti
    di OBS, dan export seluruh scene collection ke OBS lewat tombol di atas.
  </p>
  <div class="field">
    <label for="cv-ratio">Kanvas</label>
    <select id="cv-ratio" value={builder.orientation} onchange={ratioChange}>
      <option value="landscape">1920 × 1080 (16:9)</option>
      <option value="portrait">1080 × 1920 (9:16)</option>
    </select>
  </div>
  <div class="field">
    <label for="cv-backdrop">Latar</label>
    <select id="cv-backdrop" value={builder.canvasBackdrop} onchange={backdropChange}>
      <option value="">transparan</option>
      <option value="dark">gelap</option>
      <option value="light">terang</option>
      <option value="bg1">background 1</option>
      <option value="bg2">background 2</option>
    </select>
  </div>

  <div class="canvas-editor">
    <div class="canvas-toolbar">
      <span class="canvas-toolbar-title">Scene collection</span>
      <button
        class="btn btn--primary"
        type="button"
        id="cv-export"
        disabled={builder.exportDisabled}
        onclick={() => builder.exportObs()}
      >
        {builder.exporting ? 'Menyiapkan…' : 'Export OBS'}
      </button>
      <span class="canvas-count" id="cv-count">{builder.canvasCountText}</span>
      {#if pickerKind}
        <div
          class="cv-picker-backdrop"
          role="presentation"
          onclick={(event) => {
            if (event.target === event.currentTarget) closePicker()
          }}
        >
          <div
            class="cv-picker"
            id="cv-picker"
            bind:this={pickerEl}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cv-picker-title"
            tabindex="-1"
            onkeydown={pickerKeydown}
          >
            <header class="cv-picker-head">
              <div>
                <p class="cv-picker-kicker">
                  Tambah ke {activeScene?.name ?? 'scene aktif'}
                </p>
                <h2 class="cv-picker-title" id="cv-picker-title">Pilih source</h2>
              </div>
              <button
                type="button"
                class="cv-picker-close"
                aria-label="Tutup pemilih overlay"
                onclick={closePicker}
              >
                ×
              </button>
            </header>

            <div class="cv-picker-kinds" role="group" aria-label="Jenis source">
              {#each pickerKinds as entry (entry.kind)}
                <button
                  type="button"
                  class="cv-picker-kind"
                  class:is-active={pickerKind === entry.kind}
                  aria-pressed={pickerKind === entry.kind}
                  onclick={() => switchPickerKind(entry.kind)}
                >
                  {entry.label}
                </button>
              {/each}
            </div>

            <div class="cv-picker-search">
              <span class="cv-picker-search-icon" aria-hidden="true">
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                  <circle cx="8.5" cy="8.5" r="5" stroke="currentColor" stroke-width="2" />
                  <path d="M12.5 12.5L17 17" stroke="currentColor" stroke-width="2" stroke-linecap="square" />
                </svg>
              </span>
              <input
                type="search"
                aria-label="Cari overlay"
                placeholder="Cari nama overlay, file, atau tema…"
                autocomplete="off"
                spellcheck="false"
                bind:value={pickerQuery}
              />
              {#if pickerQuery}
                <button
                  type="button"
                  class="cv-picker-clear"
                  aria-label="Bersihkan pencarian"
                  onclick={() => (pickerQuery = '')}
                >
                  ×
                </button>
              {/if}
            </div>

            <div class="cv-picker-body">
              {#if !pickerSearching}
                <nav class="cv-picker-themes" aria-label="Tema">
                  {#each pickerGroups as group (group.theme)}
                    <button
                      type="button"
                      class="cv-picker-theme"
                      class:is-active={group.theme === pickerThemeId}
                      aria-pressed={group.theme === pickerThemeId}
                      onclick={() => (pickerTheme = group.theme)}
                    >
                      <span class="cv-picker-theme-name">{group.theme}</span>
                      {#if group.theme === pickerPreferred}
                        <span class="cv-picker-theme-badge">terakhir</span>
                      {/if}
                      <span class="cv-picker-theme-count">{group.items.length}</span>
                    </button>
                  {/each}
                </nav>
              {/if}

              <div class="cv-picker-files">
                {#if pickerSearching}
                  <p class="cv-picker-result">
                    {pickerFiles.length} hasil untuk “{pickerQuery.trim()}”
                  </p>
                {/if}
                {#each pickerFiles as option (option.theme + '/' + option.file)}
                  <button
                    type="button"
                    class="cv-picker-item"
                    title={option.desc || option.theme + '/' + option.file}
                    onclick={() => choose(option)}
                  >
                    <span class="cv-picker-item-main">
                      <strong>
                        {pickerSearching ? option.theme + ' · ' + option.label : option.label}
                      </strong>
                      <small>{pickerSearching ? option.file : option.theme + '/' + option.file}</small>
                    </span>
                    {#if option.desc}
                      <span class="cv-picker-item-desc">{option.desc}</span>
                    {/if}
                  </button>
                {:else}
                  <p class="cv-picker-empty">
                    Tidak ada overlay yang cocok dengan “{pickerQuery.trim()}”.
                  </p>
                {/each}
              </div>
            </div>

            <footer class="cv-picker-foot">
              <span>
                {pickerSearching
                  ? pickerFiles.length + ' / ' + pickerOptions.length + ' overlay'
                  : pickerOptions.length + ' overlay tersedia'}
              </span>
              <span class="cv-picker-hint">↑↓ pilih · Enter tambah · Esc tutup</span>
            </footer>
          </div>
        </div>
      {/if}
    </div>

    {#if builder.exportStatus.text}
      <p
        class="cv-export-status"
        class:is-warn={builder.exportStatus.warn}
        role="status"
        aria-live="polite"
      >
        {builder.exportStatus.text}
      </p>
    {/if}

    <div class="canvas-main">
      <section class="cv-panel cv-scenes" aria-label="Daftar scene">
        <header class="cv-panel-head">
          <span>Scenes</span>
          <span class="cv-panel-count" id="cv-scene-count">{builder.scenes.length}</span>
        </header>
        <ol class="cv-scene-list" id="cv-scene-list">
          {#each builder.scenes as scene (scene.id)}
            <li
              class="cv-scene-row"
              class:is-selected={scene.id === builder.activeSceneId}
              data-scene-id={scene.id}
            >
              <button
                type="button"
                class="cv-scene-btn"
                title="Pindah ke scene {scene.name}"
                onclick={() => builder.switchScene(scene.id)}
              >
                <span class="cv-scene-name">{scene.name}</span>
                <span class="cv-scene-meta">{scene.sources.length} src</span>
              </button>
            </li>
          {/each}
        </ol>
        <div class="cv-panel-actions">
          <button class="btn btn--tiny" type="button" id="cv-scene-add" onclick={() => builder.addScene()}>
            + Scene
          </button>
          <button
            class="cv-mini"
            type="button"
            id="cv-scene-duplicate"
            title="Duplikat scene"
            disabled={!activeScene}
            onclick={() => builder.duplicateActiveScene()}
          >
            ⧉
          </button>
          <button
            class="cv-mini"
            type="button"
            id="cv-scene-up"
            title="Naikkan scene"
            disabled={!activeScene || activeIndex <= 0}
            onclick={() => builder.moveActiveScene(-1)}
          >
            ↑
          </button>
          <button
            class="cv-mini"
            type="button"
            id="cv-scene-down"
            title="Turunkan scene"
            disabled={!activeScene || activeIndex >= builder.scenes.length - 1}
            onclick={() => builder.moveActiveScene(1)}
          >
            ↓
          </button>
          <button
            class="cv-mini"
            type="button"
            id="cv-scene-remove"
            title="Hapus scene"
            disabled={!activeScene}
            onclick={() => builder.removeActiveScene()}
          >
            ×
          </button>
        </div>
        <label class="cv-scene-rename">
          <span>Nama scene</span>
          <input
            id="cv-scene-name"
            type="text"
            autocomplete="off"
            disabled={!activeScene}
            value={activeScene?.name ?? ''}
            oninput={renameSceneInput}
            onblur={renameSceneCommit}
            onkeydown={renameSceneKeydown}
          />
        </label>
      </section>

      <section class="cv-panel cv-sources-panel" aria-label="Daftar source scene aktif">
        <header class="cv-panel-head">
          <span>Sources</span>
          <span class="cv-panel-count" id="cv-source-count">{builder.sources.length}</span>
        </header>
        <div class="cv-add-row">
          <button
            class="btn btn--tiny btn--primary"
            type="button"
            id="cv-source-add"
            data-cv-add
            title="Tambah Overlay, Live chat, atau Tako ke scene aktif"
            onclick={() => openPicker(pickerKind ?? 'scene')}
          >
            + Tambah source
          </button>
          <button
            class="btn btn--tiny"
            type="button"
            id="cv-source-existing"
            data-cv-existing
            title="Tambah source yang sudah ada — audio dan pengaturannya tetap satu sumber"
            onclick={toggleExisting}
          >
            + Existing
          </button>
          <button
            class="btn btn--tiny"
            type="button"
            id="cv-source-remove"
            title="Hapus source terpilih"
            disabled={!selected}
            onclick={() => selected && builder.removeSource(selected.id)}
          >
            − Hapus
          </button>
        </div>
        {#if existingOpen}
          <div
            class="cv-picker-backdrop"
            role="presentation"
            onclick={(event) => {
              if (event.target === event.currentTarget) existingOpen = false
            }}
          >
            <div
              class="cv-picker cv-picker--existing"
              id="cv-existing-picker"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cv-existing-title"
              tabindex="-1"
            >
              <header class="cv-picker-head">
                <div>
                  <p class="cv-picker-kicker">
                    Tambah ke {activeScene?.name ?? 'scene aktif'}
                  </p>
                  <h2 class="cv-picker-title" id="cv-existing-title">Pakai source yang sudah ada</h2>
                </div>
                <button
                  type="button"
                  class="cv-picker-close"
                  aria-label="Tutup daftar source yang sudah ada"
                  onclick={() => (existingOpen = false)}
                >
                  ×
                </button>
              </header>

              <div class="cv-picker-search">
                <span class="cv-picker-search-icon" aria-hidden="true">
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="none">
                    <circle cx="8.5" cy="8.5" r="5" stroke="currentColor" stroke-width="2" />
                    <path
                      d="M12.5 12.5L17 17"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="square"
                    />
                  </svg>
                </span>
                <input
                  type="search"
                  aria-label="Cari source yang sudah ada"
                  placeholder="Cari nama source, tema, atau scene…"
                  autocomplete="off"
                  spellcheck="false"
                  bind:value={existingQuery}
                />
                {#if existingQuery}
                  <button
                    type="button"
                    class="cv-picker-clear"
                    aria-label="Bersihkan pencarian"
                    onclick={() => (existingQuery = '')}
                  >
                    ×
                  </button>
                {/if}
              </div>

              <p class="cv-existing-note">
                Audio dan pengaturan browser source dibagi; posisi, ukuran, crop, dan layer
                tetap per scene.
              </p>

              <div class="cv-existing-list">
                {#if existingFiltered.length}
                  {#each existingFiltered as entry (entry.sourceId)}
                    <button
                      class="cv-existing-item"
                      type="button"
                      disabled={entry.inActiveScene}
                      title={entry.inActiveScene
                        ? 'Source ini sudah ada di scene aktif'
                        : 'Tambahkan ' + entry.label + ' ke scene aktif'}
                      onclick={() => chooseExisting(entry.sourceId)}
                    >
                      <span class="cv-existing-main">
                        <strong>{entry.label}</strong>
                        <small>{kindLabel(entry.kind)} · {entry.theme}/{entry.file}</small>
                      </span>
                      <span
                        class="cv-existing-scenes"
                        class:is-current={entry.inActiveScene}
                      >
                        {entry.inActiveScene
                          ? 'sudah di scene ini'
                          : entry.sceneNames.join(' · ')}
                      </span>
                    </button>
                  {/each}
                {:else if referenceSources.length}
                  <p class="cv-picker-empty">
                    Tidak ada source yang cocok dengan “{existingQuery.trim()}”.
                  </p>
                {:else}
                  <p class="cv-picker-empty">
                    Belum ada source. Tambahkan source baru dulu, lalu pakai ulang di scene lain.
                  </p>
                {/if}
              </div>

              <footer class="cv-picker-foot">
                <span>
                  {existingQuery.trim()
                    ? existingFiltered.length + ' / ' + referenceSources.length + ' source'
                    : referenceSources.length + ' source tersedia'}
                </span>
                <span class="cv-picker-hint">Klik untuk menambah · Esc tutup</span>
              </footer>
            </div>
          </div>
        {/if}
        <ol class="cv-list" id="cv-sources">
          {#each builder.sourceRows as row (row.id)}
            <li class="cv-row" class:is-selected={row.id === builder.selectedId} data-id={row.id}>
              <button
                type="button"
                class="cv-row-main"
                data-act="select"
                onclick={() => builder.selectSource(row.id)}
              >
                <span class="cv-kind">{row.short}</span>
                <span class="cv-name">{row.label}</span>
                {#if row.sharedCount > 1}
                  <span
                    class="cv-shared"
                    title="Dipakai di {row.sharedCount} scene; audio dan pengaturan satu sumber"
                  >
                    ⇄{row.sharedCount}
                  </span>
                {/if}
              </button>
              <button
                class="cv-mini"
                class:is-off={!row.visible}
                type="button"
                title={row.visible ? 'Sembunyikan source' : 'Tampilkan source'}
                onclick={() => builder.toggleSourceVisible(row.id)}
              >
                {row.visible ? 'V' : '-'}
              </button>
              <button
                class="cv-mini"
                class:is-off={row.locked}
                type="button"
                title={row.locked ? 'Buka kunci' : 'Kunci posisi'}
                onclick={() => builder.toggleSourceLocked(row.id)}
              >
                {row.locked ? 'L' : 'U'}
              </button>
              <button
                class="cv-mini"
                type="button"
                title="Naikkan layer"
                onclick={() => builder.moveSourceLayer(row.id, 1)}
              >
                ↑
              </button>
              <button
                class="cv-mini"
                type="button"
                title="Turunkan layer"
                onclick={() => builder.moveSourceLayer(row.id, -1)}
              >
                ↓
              </button>
            </li>
          {/each}
        </ol>
        {#if !builder.sources.length}
          <p class="cv-empty" id="cv-empty">
            Scene ini belum punya source. Klik <strong>+ Overlay</strong> untuk mulai.
          </p>
        {/if}
      </section>

      {#if selected}
        <div class="cv-props" id="cv-props">
          <p class="cv-props-title" id="cv-props-title">
            {kindLabel(selected.kind)} — {selected.theme}/{selected.file}
          </p>
          {#if builder.selectedSharedCount > 1}
            <p class="cv-shared-note">
              Source ini dipakai di {builder.selectedSharedCount} scene. Perubahan nama,
              tema, URL, dan opsi browser source berlaku untuk semuanya; posisi, ukuran,
              crop, dan layer tetap per scene.
            </p>
          {/if}
          <div class="field span-2">
            <label for="cv-label">Nama source</label>
            <input
              id="cv-label"
              type="text"
              autocomplete="off"
              value={selected.label}
              oninput={(event) => builder.updateSourceLabel(inputValue(event))}
            />
          </div>
          {#if selected.kind === 'chat'}
            <div class="field span-2" id="cv-chatid-field">
              <label for="cv-chatid">chatId (video YouTube — Export OBS)</label>
              <input
                id="cv-chatid"
                type="text"
                placeholder="VIDEO_ID (bukan URL)"
                autocomplete="off"
                value={selected.values?.chatId ?? ''}
                oninput={(event) => builder.updateSourceChatId(inputValue(event))}
              />
            </div>
          {/if}
          <div class="field">
            <label for="cv-x">X</label>
            <input
              id="cv-x"
              type="number"
              step="10"
              autocomplete="off"
              value={selected.x}
              oninput={(event) => updateBox('x', event)}
              onchange={(event) => updateBox('x', event)}
            />
          </div>
          <div class="field">
            <label for="cv-y">Y</label>
            <input
              id="cv-y"
              type="number"
              step="10"
              autocomplete="off"
              value={selected.y}
              oninput={(event) => updateBox('y', event)}
              onchange={(event) => updateBox('y', event)}
            />
          </div>
          <div class="field">
            <label for="cv-w">Lebar</label>
            <input
              id="cv-w"
              type="number"
              step="10"
              autocomplete="off"
              value={selected.w}
              oninput={(event) => updateBox('w', event)}
              onchange={(event) => updateBox('w', event)}
            />
          </div>
          <div class="field">
            <label for="cv-h">Tinggi</label>
            <input
              id="cv-h"
              type="number"
              step="10"
              autocomplete="off"
              value={selected.h}
              oninput={(event) => updateBox('h', event)}
              onchange={(event) => updateBox('h', event)}
            />
          </div>
          <div class="field">
            <label for="cv-crop-left">Crop kiri</label>
            <input
              id="cv-crop-left"
              type="number"
              min="0"
              step="10"
              autocomplete="off"
              value={selected.cropLeft ?? 0}
              oninput={(event) => updateCrop('cropLeft', event)}
              onchange={(event) => updateCrop('cropLeft', event)}
            />
          </div>
          <div class="field">
            <label for="cv-crop-top">Crop atas</label>
            <input
              id="cv-crop-top"
              type="number"
              min="0"
              step="10"
              autocomplete="off"
              value={selected.cropTop ?? 0}
              oninput={(event) => updateCrop('cropTop', event)}
              onchange={(event) => updateCrop('cropTop', event)}
            />
          </div>
          <div class="field">
            <label for="cv-crop-right">Crop kanan</label>
            <input
              id="cv-crop-right"
              type="number"
              min="0"
              step="10"
              autocomplete="off"
              value={selected.cropRight ?? 0}
              oninput={(event) => updateCrop('cropRight', event)}
              onchange={(event) => updateCrop('cropRight', event)}
            />
          </div>
          <div class="field">
            <label for="cv-crop-bottom">Crop bawah</label>
            <input
              id="cv-crop-bottom"
              type="number"
              min="0"
              step="10"
              autocomplete="off"
              value={selected.cropBottom ?? 0}
              oninput={(event) => updateCrop('cropBottom', event)}
              onchange={(event) => updateCrop('cropBottom', event)}
            />
          </div>
          <div class="field">
            <label for="cv-visible">Terlihat</label>
            <select id="cv-visible" value={selected.visible ? '1' : '0'} onchange={visibleChange}>
              <option value="1">ya</option>
              <option value="0">tidak</option>
            </select>
          </div>
          <div class="field">
            <label for="cv-lock">Kunci posisi</label>
            <select id="cv-lock" value={selected.locked ? '1' : '0'} onchange={lockedChange}>
              <option value="0">tidak</option>
              <option value="1">ya</option>
            </select>
          </div>
          <div class="field span-2 cv-options">
            <span class="cv-options-title">Opsi browser source</span>
            <label class="cv-check" for="cv-control-audio">
              <input
                id="cv-control-audio"
                type="checkbox"
                checked={selected.controlAudio ?? false}
                onchange={(event) => optionChange('controlAudio', event)}
              />
              Control audio via OBS
            </label>
            <label class="cv-check" for="cv-shutdown">
              <input
                id="cv-shutdown"
                type="checkbox"
                checked={selected.shutdown ?? false}
                onchange={(event) => optionChange('shutdown', event)}
              />
              Shutdown source when not visible
            </label>
            <label class="cv-check" for="cv-refresh-active">
              <input
                id="cv-refresh-active"
                type="checkbox"
                checked={selected.refreshWhenActive ?? false}
                onchange={(event) => optionChange('refreshWhenActive', event)}
              />
              Refresh browser when scene becomes active
            </label>
          </div>
          <div class="field span-2">
            <span class="field-spacer" aria-hidden="true">&nbsp;</span>
            <button class="btn" type="button" id="cv-crop-reset" onclick={() => builder.resetSourceCrop()}>
              Reset crop
            </button>
          </div>
          <div class="field span-2">
            <span class="field-spacer" aria-hidden="true">&nbsp;</span>
            <button
              class="btn"
              type="button"
              id="cv-duplicate"
              onclick={() => builder.duplicateSource(selected.id)}
            >
              Duplikat source
            </button>
          </div>
          <div class="field span-2">
            <span class="field-spacer" aria-hidden="true">&nbsp;</span>
            <button
              class="btn"
              type="button"
              id="cv-remove"
              onclick={() => builder.removeSource(selected.id)}
            >
              Hapus source
            </button>
          </div>
        </div>
      {/if}
    </div>
  </div>
</div>
