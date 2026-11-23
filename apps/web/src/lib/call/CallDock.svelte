<!--
  The dock at the bottom: you and your people. Every button has a visible
  label (an icon alone doesn't say "room" or "save data"), toggles carry
  aria-pressed, and off states show a slash (never color alone).
  Mic · Camera · People · Notes · Radio | Leave
  Where you are (Room | Canvas) lives in the top bar; devices and Save data
  live in the Menu.
-->
<script lang="ts">
  import type { Call } from './call.svelte';

  interface Props {
    call: Call;
    /** Your camera is showing (off: your avatar shows instead). */
    cameraOn: boolean;
    onCamera: () => void;
    /** Everyone at the party, at their seats (the room strip / guests). */
    peopleOn: boolean;
    onPeople: () => void;
    notesOn: boolean;
    unread: number;
    onNotes: () => void;
    radioOn: boolean;
    radioPlaying: boolean;
    onRadio: () => void;
    /** Asks first (see LeaveDialog). */
    onLeave: () => void;
    /** The call is on another of your devices (its name), so this one stays out of it. */
    elsewhere?: string | null;
    /** Open "Your devices". */
    onDevices?: () => void;
  }
  let { call, cameraOn, onCamera, peopleOn, onPeople, notesOn, unread, onNotes, radioOn, radioPlaying, onRadio, onLeave, elsewhere = null, onDevices }: Props = $props();
</script>

<nav class="dock" aria-label="You and your people">
  {#if elsewhere}
    <!-- One call per artist: video and mic live on the device that holds the call. -->
    <button type="button" class="where" onclick={onDevices}>Camera and mic: {elsewhere}</button>
  {:else if call.status === 'unavailable' || call.status === 'error'}
    <!-- Keep the honest reason visible; the party works without video. -->
    <p class="note" role="status">{call.note || 'Video is unavailable.'}</p>
  {:else if call.status === 'connecting'}
    <p class="note" role="status">Connecting video…</p>
  {:else}
    <button type="button" class="av" aria-pressed={call.micOn} onclick={() => call.toggleMic()}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>{#if !call.micOn}<line x1="1" y1="1" x2="23" y2="23"/>{/if}</svg>
      <span class="label">{call.micOn ? 'Mute' : 'Unmute'}</span>
    </button>
    <button type="button" class="av" aria-pressed={cameraOn} onclick={onCamera}>
      {#if cameraOn}
        <svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
      {:else}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
      {/if}
      <span class="label">{cameraOn ? 'Stop video' : 'Start video'}</span>
    </button>
    {#if call.note}<p class="note" role="status">{call.note}</p>{/if}
  {/if}

  <button type="button" aria-pressed={peopleOn} onclick={onPeople}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a5 5 0 0 1 6 4.8"/></svg>
    <span class="label">People</span>
  </button>
  <button type="button" aria-pressed={notesOn} onclick={onNotes}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8.5 8h7M8.5 12h7M8.5 16h4"/></svg>
    <span class="label">Notes{#if unread}<span class="badge" aria-hidden="true">{unread}</span><span class="sr-only">, {unread} new</span>{/if}</span>
  </button>
  <button type="button" aria-pressed={radioOn} onclick={onRadio}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="8" width="19" height="13" rx="2"/><circle cx="8.5" cy="14.5" r="3"/><path d="M14.5 12.5h4M14.5 16.5h4M6 8l11-5"/></svg>
    <span class="label">Radio{#if radioPlaying}<span class="badge" aria-hidden="true">on</span><span class="sr-only">, playing</span>{/if}</span>
  </button>

  <span class="divider" aria-hidden="true"></span>
  <button type="button" class="leave" onclick={onLeave}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
    <span class="label">Leave</span>
  </button>
</nav>

<style lang="scss">
  @use '../../styles/tokens' as *;
  @use '../../styles/mixins' as *;

  .dock {
    position: fixed;
    z-index: 30;
    left: 50%;
    bottom: 1rem;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.5rem;
    border-radius: 18px;
    background: rgb(24 16 11 / 0.92);
    border: 1px solid rgb(255 230 200 / 0.16);

    button {
      @include tap-target;
      display: grid;
      place-items: center;
      align-content: center;
      gap: 2px;
      min-width: 3.5rem;
      padding: 0.25rem 0.5rem;
      border: 0;
      border-radius: $radius-md;
      background: rgb(243 234 217 / 0.12);
      color: $cream;

      &:hover {
        background: rgb(243 234 217 / 0.2);
      }
      &:focus-visible {
        outline: 3px solid $focus;
        outline-offset: 2px;
      }

      svg {
        width: 22px;
        height: 22px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    }

    // Off toggles read as off: dimmer, and their icon already carries a slash.
    // Panels that are open: lit, with an orange underline.
    button:not(.av)[aria-pressed='true'] {
      background: rgb(243 234 217 / 0.26);
      box-shadow: inset 0 -3px 0 $cadmium-orange;
    }
    .av[aria-pressed='false'] {
      color: $cream-muted;
      background: rgb(243 234 217 / 0.06);
    }

    .label {
      font-size: 0.75rem;
      line-height: 1.1;
      white-space: nowrap;
    }
    .badge {
      display: inline-grid;
      place-items: center;
      min-width: 1.125rem;
      height: 1.125rem;
      margin-left: 0.25rem;
      padding: 0 0.25rem;
      border-radius: 999px;
      background: $cadmium-orange;
      color: #21160d;
      font-size: 0.6875rem;
      font-weight: 700;
    }
    .divider {
      align-self: stretch;
      width: 1px;
      margin: 0.25rem 0.125rem;
      background: rgb(255 230 200 / 0.2);
    }

    .where {
      padding: 0 0.875rem;
      font-size: 0.875rem;
      white-space: nowrap;
    }

    .leave {
      color: #ff9c9c;
      &:hover {
        background: rgb(179 36 47 / 0.3);
      }
    }

    .note {
      margin: 0;
      padding: 0 0.75rem;
      min-height: $tap-min;
      display: flex;
      align-items: center;
      font-size: 0.875rem;
      color: $cream-muted;
      white-space: nowrap;
    }
  }
  @media (max-width: 600px) {
    .dock { width: max-content; max-width: calc(100% - 8px); bottom: 0.5rem; gap: 0.125rem; padding: 0.25rem; flex-wrap: wrap; justify-content: center; }
    .dock button { min-width: 3rem; padding: 0.25rem; }
    .dock .note { white-space: normal; text-align: center; }
    .dock .where { white-space: normal; overflow-wrap: anywhere; }
  }
</style>
