<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'
  import CanvasSourceView from './CanvasSourceView.svelte'

  let layerEl = $state<HTMLDivElement | null>(null)
  let altHeld = $state(false)

  $effect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key === 'Alt') altHeld = true
    }
    const up = (event: KeyboardEvent) => {
      if (event.key === 'Alt') altHeld = false
    }
    const blur = () => {
      altHeld = false
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  })

  function deselect(event: PointerEvent) {
    if (event.target !== layerEl) return
    builder.selectSource(null)
  }
</script>

<div class="canvas-layer" bind:this={layerEl} role="application" aria-label="Kanvas scene" onpointerdown={deselect}>
  {#each builder.sources as source (source.id)}
    <CanvasSourceView
      {source}
      scale={builder.canvasScale}
      selected={source.id === builder.selectedId}
      {altHeld}
      refreshToken={builder.refreshToken}
    />
  {/each}
</div>
