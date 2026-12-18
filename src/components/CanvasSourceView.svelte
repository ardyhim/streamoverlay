<script lang="ts">
  import {
    absoluteUrl,
    builder,
    getChatCss,
    getTakoTemplate
  } from '../lib/builder-state.svelte.ts'
  import {
    clampBox,
    cropByHandle,
    cropOf,
    snapMove,
    type Box,
    type CanvasSource,
    type SourceCrop
  } from '../lib/canvas.ts'
  import { sceneUrl } from '../lib/url.ts'
  import { chatPreviewHtml } from '../lib/chat-preview.ts'
  import { escapeHtml, fillTako, takoValuesFromRaw, withBase } from '../lib/tako.ts'

  interface Props {
    source: CanvasSource
    scale: number
    selected: boolean
    altHeld: boolean
    refreshToken: number
  }

  let { source, scale, selected, altHeld, refreshToken }: Props = $props()

  let sceneSrc = $state('')
  let srcdoc = $state('')
  let template = $state('')

  function errorHtml(path: string): string {
    return (
      '<!DOCTYPE html><html><body style="margin:0;padding:8px;font:12px monospace;color:#666">' +
      'Gagal memuat ' + escapeHtml(path) + '</body></html>'
    )
  }

  $effect(() => {
    if (source.kind !== 'scene') return
    const url = sceneUrl(source.theme, source.file, source.values)
    void refreshToken
    const timer = setTimeout(() => {
      sceneSrc = url + (url.includes('?') ? '&' : '?') + '_r=' + Date.now()
    }, 350)
    return () => clearTimeout(timer)
  })

  $effect(() => {
    if (source.kind !== 'chat') return
    const path = source.theme + '/' + source.file
    void refreshToken
    let alive = true
    if (!source.file) {
      srcdoc = errorHtml(path)
      return
    }
    getChatCss(path)
      .then((css) => {
        if (alive) {
          srcdoc = chatPreviewHtml(css, source.theme)
        }
      })
      .catch(() => {
        if (!alive) return
        srcdoc = errorHtml(path)
      })
    return () => {
      alive = false
    }
  })

  $effect(() => {
    if (source.kind !== 'tako') return
    const path = source.theme + '/' + source.file
    void refreshToken
    let alive = true
    template = ''
    getTakoTemplate(path)
      .then((html) => {
        if (!alive) return
        template = html
      })
      .catch(() => {
        if (!alive) return
        template = ''
        srcdoc = errorHtml(path)
      })
    return () => {
      alive = false
    }
  })

  $effect(() => {
    if (source.kind !== 'tako') return
    const html = template
    const theme = source.theme
    const values = { ...source.values }
    if (!html) return
    const timer = setTimeout(() => {
      srcdoc = withBase(
        fillTako(html, takoValuesFromRaw(values, source.file)),
        absoluteUrl(theme + '/tako/')
      )
    }, 300)
    return () => clearTimeout(timer)
  })

  interface DragState {
    pointerId: number
    handle: string
    startX: number
    startY: number
    scale: number
    cropping: boolean
    box: Box
    crop: SourceCrop
  }

  let drag = $state<DragState | null>(null)

  function onPointerDown(event: PointerEvent) {
    const handle = (event.target as HTMLElement).getAttribute('data-handle') || 'move'
    builder.selectSource(source.id)
    const target = event.currentTarget as HTMLElement
    target.focus?.({ preventScroll: true })
    if (source.locked) {
      event.preventDefault()
      return
    }
    drag = {
      pointerId: event.pointerId,
      handle,
      startX: event.clientX,
      startY: event.clientY,
      scale,
      cropping: event.altKey && handle !== 'move',
      box: { x: source.x, y: source.y, w: source.w, h: source.h },
      crop: cropOf(source)
    }
    try {
      target.setPointerCapture?.(event.pointerId)
    } catch {
      // Pointer sintetis/test tidak punya pointer aktif; drag tetap jalan.
    }
    event.preventDefault()
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    const dx = (event.clientX - drag.startX) / drag.scale
    const dy = (event.clientY - drag.startY) / drag.scale

    if (drag.cropping) {
      const result = cropByHandle(
        {
          ...drag.box,
          cropLeft: drag.crop.left,
          cropTop: drag.crop.top,
          cropRight: drag.crop.right,
          cropBottom: drag.crop.bottom
        },
        drag.handle,
        dx,
        dy,
        builder.model
      )
      source.x = result.x
      source.y = result.y
      source.w = result.w
      source.h = result.h
      source.cropLeft = result.cropLeft
      source.cropTop = result.cropTop
      source.cropRight = result.cropRight
      source.cropBottom = result.cropBottom
      event.preventDefault()
      return
    }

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

    let box = clampBox({ x, y, w, h }, builder.model)
    if (drag.handle === 'move') box = snapMove(box, builder.model)
    source.x = box.x
    source.y = box.y
    source.w = box.w
    source.h = box.h
    event.preventDefault()
  }

  function endDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return
    drag = null
    builder.save()
  }

  const wrapperStyle = $derived(
    'left:' + source.x * scale + 'px;' +
      'top:' + source.y * scale + 'px;' +
      'width:' + source.w * scale + 'px;' +
      'height:' + source.h * scale + 'px;' +
      'z-index:' + source.z
  )

  const crop = $derived(cropOf(source))

  const frameStyle = $derived.by(() => {
    const contentWidth = source.w + crop.left + crop.right
    const contentHeight = source.h + crop.top + crop.bottom
    return (
      'width:' + contentWidth + 'px;' +
      'height:' + contentHeight + 'px;' +
      'left:' + -crop.left * scale + 'px;' +
      'top:' + -crop.top * scale + 'px;' +
      'transform:scale(' + scale + ');' +
      'transform-origin:top left'
    )
  })

  const tagText = $derived(altHeld ? 'CROP · ' + source.label : source.label)
</script>

<div
  class="canvas-source"
  class:is-selected={selected}
  class:is-hidden={!source.visible}
  class:is-locked={source.locked}
  class:is-crop-alt={altHeld}
  style={wrapperStyle}
  tabindex="-1"
  role="group"
  aria-label={source.label}
  data-cv-id={source.id}
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={endDrag}
  onpointercancel={endDrag}
>
  <div class="canvas-source-clip">
    {#if source.kind === 'scene'}
      <iframe
        src={sceneSrc}
        title={source.label}
        allow="autoplay; encrypted-media"
        style={frameStyle}
      ></iframe>
    {:else}
      <iframe
        srcdoc={srcdoc}
        title={source.label}
        allow="autoplay; encrypted-media"
        style={frameStyle}
      ></iframe>
    {/if}
  </div>
  <span class="canvas-source-tag" class:is-inside={source.y * scale < 20}>{tagText}</span>
  {#each ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as handle}
    <span class="chat-handle" data-handle={handle}></span>
  {/each}
</div>
