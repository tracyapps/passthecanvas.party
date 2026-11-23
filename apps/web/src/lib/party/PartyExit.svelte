<!--
  After a party: you left, or the host ended it. Never a dead end: there's
  always a way back in (if the party is still on), to your studio, or home.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { accountState, initializeAccount } from '../account/account.svelte';

  interface Props {
    partyId: string;
    /** The host's name when they ended the party; null when you left yourself. */
    endedBy: string | null;
    /** Go back to the join form for this party. */
    onrejoin: () => void;
  }
  let { partyId, endedBy, onrejoin }: Props = $props();

  let heading: HTMLHeadingElement;
  onMount(() => {
    void initializeAccount();
    heading.focus(); // so screen readers hear where they are now
  });
</script>

<svelte:head><title>{endedBy ? 'The party ended' : 'You left the party'} — Pass the Canvas</title></svelte:head>

<section class="card" aria-labelledby="exit-title">
  <p class="tape">{partyId}</p>
  <h1 id="exit-title" tabindex="-1" bind:this={heading}>{endedBy ? `${endedBy} ended the party.` : 'You left the party.'}</h1>
  <p>{endedBy ? 'Thanks for painting together. The canvases and the call are closed now.' : 'The party is still going for everyone else. You can go back in any time while it lasts.'}</p>
  <div class="actions">
    {#if !endedBy}<button type="button" class="primary" onclick={onrejoin}>Go back in</button>{/if}
    {#if accountState.userId}<a class={endedBy ? 'primary' : ''} href="/account">Go to your studio</a>{/if}
    <a class={endedBy && !accountState.userId ? 'primary' : ''} href="/">Home</a>
  </div>
</section>

<style lang="scss">
  @use '../../styles/tokens' as *;
  @use '../../styles/mixins' as *;

  .card {
    width: min(30rem, 100%);
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 2rem;
    background: $paper;
    color: $walnut-900;
    box-shadow: 0 24px 50px rgb(0 0 0 / 0.5);
    transform: rotate(-0.6deg);
  }
  .tape { @include tape-label; align-self: flex-start; margin: 0; font-size: 1.25rem; }
  h1 { margin: 0; font-size: 2rem; }
  h1:focus { outline: none; }
  p { margin: 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 0.75rem; }
  button, a {
    display: inline-grid;
    place-items: center;
    min-height: 3rem;
    padding: 0 1.25rem;
    border: 2px solid $walnut-900;
    border-radius: $radius-pill;
    background: transparent;
    color: $walnut-900;
    font: inherit;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
  }
  .primary { background: $walnut-900; color: $cream; }
  button:focus-visible, a:focus-visible { outline: 3px solid #276777; outline-offset: 3px; }
</style>
