<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'
  import {
    THEMES,
    isTakoOverlayFile,
    itemsOf,
    themeChatStyles,
    type GalleryItem,
    type ThemeEntry
  } from '../lib/themes.ts'

  let query = $state('')
  let folder = $state('all')
  let searchEl = $state<HTMLInputElement | null>(null)

  const all = $derived(
    THEMES.flatMap((theme) => itemsOf(theme).map((item) => ({ theme, item })))
  )
  const scoped = $derived(
    folder === 'all' ? all : all.filter((entry) => entry.theme.id === folder)
  )
  const filtered = $derived.by(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return scoped
    return scoped.filter(({ theme, item }) =>
      (theme.id + ' ' + item.label + ' ' + item.file + ' ' + item.desc)
        .toLowerCase()
        .includes(needle)
    )
  })

  function previewMode(theme: ThemeEntry, item: GalleryItem): 'tako' | 'chat' | null {
    if (item.kind === 'source' && isTakoOverlayFile(item.file)) return 'tako'
    if (
      item.kind === 'css' &&
      themeChatStyles(theme).some((extra) => extra.file === item.file)
    ) {
      return 'chat'
    }
    return null
  }

  function showPreview(theme: ThemeEntry, item: GalleryItem) {
    const mode = previewMode(theme, item)
    if (!mode) return
    builder.showPreview(mode, theme.id, item.file)
    document.querySelector('.builder')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  $effect(() => {
    const onKeydown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName ?? ''
      const typing = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA'
      if (event.key === '/' && !typing) {
        event.preventDefault()
        searchEl?.focus()
        searchEl?.select()
      }
      if (event.key === 'Escape' && document.activeElement === searchEl) {
        query = ''
        searchEl?.blur()
      }
    }
    document.addEventListener('keydown', onKeydown)
    return () => document.removeEventListener('keydown', onKeydown)
  })
</script>

<div class="toolbar">
  <div class="toolbar-row">
    <div class="search">
      <input
        id="search"
        type="search"
        placeholder="Cari folder, scene, atau file…"
        aria-label="Cari overlay"
        autocomplete="off"
        bind:this={searchEl}
        bind:value={query}
      />
      <span class="hint">/</span>
    </div>
    <div class="count" id="result-count">{filtered.length} / {scoped.length} overlay</div>
  </div>
  <div class="chips" id="chips" role="group" aria-label="Filter folder">
    <button
      type="button"
      class="chip"
      class:is-active={folder === 'all'}
      aria-pressed={folder === 'all'}
      onclick={() => (folder = 'all')}
    >
      Semua<span class="n">{all.length}</span>
    </button>
    {#each THEMES as theme (theme.id)}
      <button
        type="button"
        class="chip"
        class:is-active={folder === theme.id}
        aria-pressed={folder === theme.id}
        onclick={() => (folder = theme.id)}
      >
        {theme.id}<span class="n">{itemsOf(theme).length}</span>
      </button>
    {/each}
  </div>
</div>

<div class="cards" id="gallery">
  {#each filtered as { theme, item } (theme.id + '/' + item.kind + '/' + item.file)}
    {@const mode = previewMode(theme, item)}
    {#if mode}
      <button
        type="button"
        class="card card--action"
        title={item.desc || item.file}
        onclick={() => showPreview(theme, item)}
      >
        <span class="card-top">
          <span class="tag tag--{item.kind}">{item.kind}</span>
          <span class="folder">{theme.id}/</span>
        </span>
        <span class="name">{item.label}</span>
        <span class="file">{item.file}</span>
        <span class="card-preview">
          {mode === 'tako' ? 'Preview dummy →' : 'Preview chat →'}
        </span>
      </button>
    {:else}
      <a
        class="card"
        href={item.href}
        target="_blank"
        rel="noopener"
        title={item.desc || item.file}
      >
        <span class="card-top">
          <span class="tag tag--{item.kind}">{item.kind}</span>
          <span class="folder">{theme.id}/</span>
        </span>
        <span class="name">{item.label}</span>
        <span class="file">{item.file}</span>
      </a>
    {/if}
  {/each}
</div>

{#if !filtered.length}
  <p class="empty" id="empty">Tidak ada overlay yang cocok. Coba kata kunci lain.</p>
{/if}
