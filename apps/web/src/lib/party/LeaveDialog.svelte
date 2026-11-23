<!--
  Leaving, ending, or handing off hosting: always asks first, always has a
  safe way out ("Stay"), like a video call's leave button.
  - Guest: Leave the party / Stay.
  - Host with others here: End the party for everyone / Leave and pass the
    host role on (pick who) / Stay.
  - Host alone: Leave (the party closes) / Stay.
  - mode "handoff": the host passes the role on without leaving.
  Focus starts on Stay, so a stray Enter never ends anything.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { Member } from '@ptc/shared';

  interface Props {
    mode: 'leave' | 'handoff';
    isHost: boolean;
    /** Everyone else in the party. */
    others: Member[];
    /** You have more than one device in this seat. */
    otherDevices: boolean;
    onleave: () => void;
    onend: () => void;
    /** Make this person the host (then leave too, when leaving). */
    onhandoff: (memberId: string, thenLeave: boolean) => void;
    onclose: () => void;
  }
  let { mode, isHost, others, otherDevices, onleave, onend, onhandoff, onclose }: Props = $props();

  let dialog: HTMLDialogElement;
  let stay = $state<HTMLButtonElement>();
  // Only people who are here right now can take over.
  let present = $derived(others.filter((m) => !m.away));
  let nextHost = $state('');
  $effect(() => {
    if (!present.some((m) => m.id === nextHost)) nextHost = present[0]?.id ?? '';
  });
  /** The host chose "Leave": show who takes over before leaving. */
  // svelte-ignore state_referenced_locally — the dialog opens in one mode and keeps it
  let choosing = $state(mode === 'handoff');

  onMount(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    stay?.focus();
    return () => {
      dialog.close();
      previous?.focus();
    };
  });

  let title = $derived(
    mode === 'handoff' ? 'Hand off hosting'
      : !isHost ? 'Leave the party?'
      : present.length === 0 ? 'Leave the party?'
      : choosing ? 'Who hosts after you?'
      : 'Leave or end the party?'
  );
</script>

<dialog bind:this={dialog} class="leave" aria-labelledby="leave-title" aria-describedby="leave-body" oncancel={(event) => { event.preventDefault(); onclose(); }}>
  <h2 id="leave-title">{title}</h2>

  {#if mode === 'handoff' || (isHost && present.length > 0 && choosing)}
    <p id="leave-body">{mode === 'handoff' ? 'The new host starts the game, runs the timer and can end the party. You stay in the party as a guest.' : 'They’ll run the timer and can end the party. The party keeps going without you.'}</p>
    {#if present.length}
      <label class="pick">New host
        <select bind:value={nextHost}>
          {#each present as member (member.id)}<option value={member.id}>{member.name}</option>{/each}
        </select>
      </label>
      <div class="actions">
        <button type="button" class={mode === 'handoff' ? 'primary' : 'danger'} disabled={!nextHost} onclick={() => onhandoff(nextHost, mode === 'leave')}>{mode === 'handoff' ? 'Make them host' : 'Make them host and leave'}</button>
        {#if mode === 'leave'}<button type="button" onclick={() => (choosing = false)}>Back</button>{/if}
        <button type="button" bind:this={stay} onclick={onclose}>{mode === 'handoff' ? 'Cancel' : 'Stay'}</button>
      </div>
    {:else}
      <p>Nobody else is here right now to take over.</p>
      <div class="actions"><button type="button" bind:this={stay} onclick={onclose}>Close</button></div>
    {/if}
  {:else if isHost && present.length > 0}
    <p id="leave-body">You’re the host. End the party for everyone, or leave and let someone else host so it keeps going.</p>
    <div class="actions stack">
      <button type="button" class="danger" onclick={onend}>End the party for everyone</button>
      <button type="button" onclick={() => (choosing = true)}>Leave and choose a new host</button>
      <button type="button" bind:this={stay} onclick={onclose}>Stay</button>
    </div>
  {:else}
    <p id="leave-body">
      {#if isHost}You’re the only one here, so the party closes when you leave.
      {:else}The party keeps going without you. You can come back in while it lasts.{/if}
      {#if otherDevices} Your other devices in this seat stay connected until you leave on them too.{/if}
    </p>
    <div class="actions">
      <button type="button" class="danger" onclick={onleave}>{isHost ? 'Leave and close the party' : 'Leave the party'}</button>
      <button type="button" bind:this={stay} onclick={onclose}>Stay</button>
    </div>
  {/if}
</dialog>

<style lang="scss">
  @use '../../styles/tokens' as *;
  dialog {
    width: min(26rem, calc(100vw - 24px));
    padding: 1.5rem;
    border: 1px solid #ae9974;
    border-radius: 8px;
    background: #221b14;
    color: $cream;
  }
  dialog::backdrop { background: #100c08b3; }
  h2 { margin: 0 0 0.5rem; font-size: 1.25rem; }
  p { margin: 0 0 1rem; line-height: 1.5; }
  .pick { display: grid; gap: 0.25rem; margin-bottom: 1rem; font-weight: 700; }
  select { min-height: 44px; padding: 0 0.5rem; border: 1px solid #9d8c67; border-radius: 4px; background: #17100c; color: $cream; font: inherit; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .actions.stack { flex-direction: column; }
  button { min-height: 44px; padding: 8px 14px; border: 1px solid #9d8c67; border-radius: 4px; background: transparent; color: $cream; font: inherit; cursor: pointer; }
  button:disabled { opacity: 0.6; cursor: default; }
  .danger { background: $alizarin; border-color: $alizarin; color: #fff; font-weight: 700; }
  .primary { background: $cream; border-color: $cream; color: $walnut-900; font-weight: 700; }
  button:focus-visible, select:focus-visible { outline: 3px solid $focus; outline-offset: 2px; }
</style>
