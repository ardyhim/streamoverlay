<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'
  import CanvasSourceView from './CanvasSourceView.svelte'

  let layerEl = $state<HTMLDivElement | null>(null)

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
      refreshToken={builder.refreshToken}
    />
  {/each}
</div>
