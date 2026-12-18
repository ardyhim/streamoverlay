<script lang="ts">
  import { builder } from '../lib/builder-state.svelte.ts'
  import {
    TAKO_ALERT,
    TAKO_LEADERBOARD,
    TAKO_MILESTONE,
    TAKO_SONG,
    TAKO_TIMER
  } from '../lib/themes.ts'

  const isSong = $derived(builder.file === TAKO_SONG)
  const isMilestone = $derived(builder.file === TAKO_MILESTONE)
  const isTimer = $derived(builder.file === TAKO_TIMER)
  const isLeaderboard = $derived(builder.file === TAKO_LEADERBOARD)
  const isAlert = $derived(
    builder.file === TAKO_ALERT ||
      (!isSong && !isMilestone && !isTimer && !isLeaderboard)
  )
  const showTitle = $derived(isMilestone || isTimer || isLeaderboard)
  const titlePlaceholder = $derived(
    isMilestone ? 'Target Bulanan' : isTimer ? 'Timer Stream' : 'Top Supporters'
  )
</script>

<p class="tako-intro">
  Preview overlay Tako memakai data dummy. Placeholder <code>&#123;&#123;...&#125;&#125;</code>
  diganti otomatis saat render, jadi tidak perlu copy ke dashboard Tako.
</p>

<div class="tako-group" hidden={!isAlert}>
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

<div class="tako-group" hidden={!showTitle}>
  <div class="field span-2">
    <label for="t-title">Judul</label>
    <input
      id="t-title"
      type="text"
      autocomplete="off"
      placeholder={titlePlaceholder}
      bind:value={builder.tako.title}
    />
  </div>
</div>

<div class="tako-group" hidden={!isMilestone}>
  <div class="field span-2">
    <label for="t-step-title">Judul langkah</label>
    <input
      id="t-step-title"
      type="text"
      autocomplete="off"
      bind:value={builder.tako.stepTitle}
    />
  </div>
  <div class="field">
    <label for="t-step-index">Langkah ke</label>
    <input
      id="t-step-index"
      type="number"
      min="1"
      max="12"
      step="1"
      bind:value={builder.tako.stepIndex}
    />
  </div>
  <div class="field">
    <label for="t-step-count">Total langkah</label>
    <input
      id="t-step-count"
      type="number"
      min="1"
      max="12"
      step="1"
      bind:value={builder.tako.stepCount}
    />
  </div>
  <div class="field">
    <label for="t-overall-percentage">Progress (%)</label>
    <input
      id="t-overall-percentage"
      type="number"
      min="0"
      max="100"
      step="1"
      bind:value={builder.tako.overallPercentage}
    />
  </div>
</div>

<div class="tako-group" hidden={!isTimer}>
  <div class="field span-2">
    <label for="t-timer-minutes">Durasi timer (menit)</label>
    <input
      id="t-timer-minutes"
      type="number"
      min="1"
      max="1440"
      step="1"
      bind:value={builder.tako.timerMinutes}
    />
  </div>
</div>
