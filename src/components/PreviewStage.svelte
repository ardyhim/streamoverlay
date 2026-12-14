<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { builder, CHAT_CANVAS } from '../lib/builder-state.svelte.ts'
  import { clampBox, type Box } from '../lib/canvas.ts'
  import { withCacheBust } from '../lib/url.ts'
  import CanvasStage from './CanvasStage.svelte'

  let stageEl = $state<HTMLDivElement | null>(null)
  let sceneSrc = $state('')

  const scale = $derived(
    builder.mode === 'tako' ? builder.stageWidth / 800 : builder.stageWidth / 1920
  )
  const backdrop = $derived(
    builder.mode === 'canvas'
      ? builder.canvasBackdrop
      : builder.mode === 'chat'
        ? builder.chatBackdrop
        : ''
  )

  onMount(() => {
    const element = stageEl
    if (!element) return
    const sync = () => {
      builder.stageWidth = element.clientWidth || 960
    }
    sync()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', sync)
      return () => window.removeEventListener('resize', sync)
    }
    const observer = new ResizeObserver(sync)
    observer.observe(element)
    return () => observer.disconnect()
  })

  $effect(() => {
    if (builder.mode !== 'scene') return
    const url = builder.scenePreviewUrl
    void builder.refreshToken
    // Jangan baca `sceneSrc` secara reaktif: efek ini menulisnya lewat timer,
    // dan dependency pada tulisannya sendiri membuat iframe reload tanpa henti.
    const delay = untrack(() => sceneSrc) ? 400 : 0
    const timer = setTimeout(() => {
      sceneSrc = withCacheBust(url, Date.now())
    }, delay)
    return () => clearTimeout(timer)
  })

  interface DragState {
    pointerId: number
    handle: string
    startX: number
    startY: number
    box: Box
  }

  let drag = $state<DragState | null>(null)

  function onChatPointerDown(event: PointerEvent) {
    const handle = (event.target as HTMLElement).getAttribute('data-handle') || 'move'
    drag = {
      pointerId: event.pointerId,
      handle,
      startX: event.clientX,
      startY: event.clientY,
      box: { ...builder.chatBox }
    }
    const target = event.currentTarget as HTMLElement
    target.setPointerCapture?.(event.pointerId)
    event.preventDefault()
  }

  function onChatPointerMove(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const stageScale = builder.stageWidth / CHAT_CANVAS.width
    const dx = (event.clientX - drag.startX) / stageScale
    const dy = (event.clientY - drag.startY) / stageScale
    const start = drag.box
    let x = start.x
    let y = start.y
    let w = start.w
    let h = start.h

    if (drag.handle === 'move') {
      x += dx
      y += dy
    } else {
      if (drag.handle.includes('e')) w += dx
      if (drag.handle.includes('s')) h += dy
      if (drag.handle.includes('w')) {
        x += dx
        w -= dx
      }
      if (drag.handle.includes('n')) {
        y += dy
        h -= dy
      }
    }

    const box = clampBox({ x, y, w, h }, CHAT_CANVAS, 160)
    builder.chatBox = box
    event.preventDefault()
  }

  function endChatDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    drag = null
  }
</script>

<div
  id="preview-stage"
  class="preview-stage"
  class:is-tako={builder.mode === 'tako'}
  class:is-chat={builder.mode === 'chat'}
  class:is-canvas={builder.mode === 'canvas'}
  data-canvas={builder.mode === 'canvas' ? builder.orientation : undefined}
  data-backdrop={backdrop || undefined}
  bind:this={stageEl}
>
  {#if builder.mode === 'canvas'}
    <CanvasStage />
  {:else if builder.mode === 'scene'}
    {#if sceneSrc}
      <iframe
        id="preview-frame"
        src={sceneSrc}
        title="Preview overlay"
        allow="autoplay; encrypted-media"
        style="transform:scale({scale});transform-origin:top left"
      ></iframe>
    {/if}
  {:else if builder.mode === 'tako'}
    <iframe
      id="preview-frame"
      srcdoc={builder.takoHtml}
      title="Preview overlay Tako"
      allow="autoplay; encrypted-media"
      style="transform:scale({scale});transform-origin:top left"
    ></iframe>
  {:else}
    <iframe
      id="preview-frame"
      srcdoc={builder.chatHtml}
      title="Preview live chat"
      allow="autoplay; encrypted-media"
      style="width:{builder.chatBox.w}px;height:{builder.chatBox.h}px;left:{builder.chatBox
        .x * scale}px;top:{builder.chatBox.y * scale}px;transform:scale({scale});transform-origin:top left"
    ></iframe>
    <div
      class="chat-frame"
      role="group"
      aria-label="Posisi kotak chat"
      style={builder.chatBoxStyle}
      onpointerdown={onChatPointerDown}
      onpointermove={onChatPointerMove}
      onpointerup={endChatDrag}
      onpointercancel={endChatDrag}
    >
      {#each ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as handle}
        <span class="chat-handle" data-handle={handle}></span>
      {/each}
    </div>
  {/if}
</div>
