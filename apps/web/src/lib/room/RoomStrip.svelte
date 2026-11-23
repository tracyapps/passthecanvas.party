<!--
  The room strip: the whole room as a thin panorama, with everyone sitting
  where they chose. It answers "who's here, and who are we waiting on?"
  while you paint, without leaving the canvas.

  How it works (no 3D viewer): the room's panorama is a flat 360° image
  (equirectangular: left edge = 180° behind, middle = straight ahead). We show
  a horizontal band of it as a CSS background, and place each person at
  left = their seat's yaw, top = their seat's pitch, from spots.json.
  The band is centered on your own seat and wraps around (repeat-x).

  Each person is a button: it opens the full room turned to face them.
-->
<script lang="ts">
  import { INITIALS_COLORS, initialsOf, type Member, type Spot } from '@ptc/shared';
  import { attachTrack, type GuestVideo } from '../call/call.svelte';

  interface Props {
    /** e.g. /studio/cream-city (the middle-of-the-room panorama and its spots). */
    roomBase: string;
    members: Member[];
    youId: string | null;
    videos: GuestVideo[];
    looks: Record<string, string>;
    /** Who's painting right now and who has passed (empty outside a round). */
    painting: string[];
    passed: string[];
    /** Band height in px; the full 360° is 7.2× this wide. */
    height?: number;
    onlook: (spotId: string) => void;
  }
  let { roomBase, members, youId, videos, looks, painting, passed, height = 120, onlook }: Props = $props();

  // The slice of the room we show, in degrees above and below the horizon.
  // Every seat in the current rooms sits between about +12° and −31°.
  const TOP = 22;
  const BOTTOM = -32;
  const SPAN = TOP - BOTTOM;

  let spots = $state<Spot[]>([]);
  $effect(() => {
    const url = `${roomBase}/spots.json`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : { spots: [] }))
      .then((data) => (spots = data.spots ?? []))
      .catch(() => (spots = []));
  });

  // Image size for this band: the band is SPAN degrees of a 180°-tall image (2:1).
  let imageHeight = $derived(height * 180 / SPAN);
  let imageWidth = $derived(imageHeight * 2);

  /** Your seat goes in the middle of the strip (or straight ahead if you haven't sat yet). */
  let centerYaw = $derived(spots.find((s) => s.id === members.find((m) => m.id === youId)?.spotId)?.yaw ?? 0);

  let seated = $derived(
    members.flatMap((member) => {
      const spot = spots.find((s) => s.id === member.spotId);
      if (!spot) return [];
      // Degrees from your seat, wrapped to 0–360, as a share of the strip.
      const x = (((spot.yaw - centerYaw + 540) % 360) / 360) * 100;
      // Kept away from the edges so nobody's face is cut off by the band.
      const y = Math.min(62, Math.max(38, ((TOP - spot.pitch) / SPAN) * 100));
      return [{ member, spot, x, y }];
    })
  );
  let standing = $derived(members.filter((m) => !spots.some((s) => s.id === m.spotId)));

  function stateOf(member: Member) {
    if (painting.includes(member.id)) return 'painting';
    if (passed.includes(member.id)) return 'passed';
    return '';
  }
  function trackOf(member: Member) {
    return videos.find((v) => v.identity === member.id)?.track ?? null;
  }
  /** Svelte action: keep a <video> showing this track. */
  function video(el: HTMLVideoElement, track: MediaStreamTrack | null) {
    attachTrack(el, track);
    return { update: (next: MediaStreamTrack | null) => attachTrack(el, next) };
  }
  // Start scrolled so your seat (the middle of the band) is in view on narrow screens.
  let scroller = $state<HTMLDivElement>();
  $effect(() => {
    if (!scroller) return;
    void imageWidth;
    scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  });
  const LOOK = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
</script>

<section class="strip" aria-label="Who's here, around the room">
  <div class="scroller" bind:this={scroller}>
    <div class="band"
      style:--h={`${height}px`}
      style:width={`${imageWidth}px`}
      style:background-image={`url('${roomBase}/panorama.webp')`}
      style:background-size={`${imageWidth}px ${imageHeight}px`}
      style:background-position={`${(-centerYaw / 360) * imageWidth}px ${-((90 - TOP) / 180) * imageHeight}px`}>
      <ul>
        {#each seated as { member, spot, x, y } (member.id)}
          {@const state = stateOf(member)}
          {@const track = trackOf(member)}
          {@const look = member.presence === 'avatar' ? looks[member.id] : undefined}
          <li style:left={`${x}%`} style:top={`${y}%`} class:you={member.id === youId} class:away={member.away}>
            <button type="button" onclick={() => onlook(spot.id)}
              aria-label={`${member.name}${member.id === youId ? ' (you)' : ''}${member.isHost ? ', host' : ''}, ${spot.label}${state ? `, ${state}` : ''}${member.away ? ', away' : ''}. Look at them in the room.`}>
              <span class="face" aria-hidden="true">
                {#if track}<video muted autoplay playsinline use:video={track}></video>
                {:else if look && LOOK.test(look)}<img src={look} alt="" />
                {:else}<span class="initials" style:background={INITIALS_COLORS[member.initialsColor]?.fill}>{initialsOf(member.name)}</span>{/if}
              </span>
              <span class="name" aria-hidden="true">{member.id === youId ? 'You' : member.name.split(' ')[0]}</span>
              {#if state}<span class={`state ${state}`} aria-hidden="true">{state}</span>{/if}
            </button>
          </li>
        {/each}
      </ul>
    </div>
  </div>
  {#if standing.length}
    <p class="standing">Not seated yet: {standing.map((m) => (m.id === youId ? 'you' : m.name)).join(', ')}</p>
  {/if}
</section>

<style lang="scss">
  @use '../../styles/tokens' as *;

  .strip { display: grid; justify-items: center; gap: 4px; width: 100%; min-width: 0; }
  /* Narrower than the whole room? Scroll sideways (your seat starts in the middle). */
  .scroller { max-width: 100%; overflow-x: auto; overflow-y: hidden; border-radius: 6px; scrollbar-width: thin; }
  .band {
    position: relative;
    height: var(--h);
    background-repeat: repeat-x;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px rgb(255 230 200 / 0.25);
  }
  ul { list-style: none; margin: 0; padding: 0; }
  li { position: absolute; translate: -50% -50%; z-index: 1; }
  li.you { z-index: 2; }
  li.away { opacity: 0.55; }
  button {
    display: grid;
    justify-items: center;
    gap: 1px;
    padding: 2px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: $cream;
    font: inherit;
    cursor: pointer;
  }
  button:focus-visible { outline: 3px solid $focus; outline-offset: 1px; }
  .face {
    display: grid;
    place-items: center;
    width: calc(var(--h) * 0.34);
    height: calc(var(--h) * 0.45);
    overflow: hidden;
    border: 2px solid $paper;
    border-radius: 4px;
    background: $paper;
    box-shadow: 0 3px 8px rgb(0 0 0 / 0.5);
  }
  .you .face { border-color: $cadmium-orange; }
  .face video, .face img { width: 100%; height: 100%; object-fit: cover; }
  .face img { object-fit: contain; }
  .initials { display: grid; place-items: center; width: 100%; height: 100%; color: #fff; font-family: $font-display; font-weight: 800; font-size: calc(var(--h) * 0.16); }
  .name, .state {
    max-width: 6rem;
    padding: 0 4px;
    border-radius: 3px;
    font-size: 11px;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name { background: rgb(12 8 6 / 0.85); }
  .state { color: #21160d; background: $tape; font-weight: 700; }
  .state.painting { background: $cadmium-orange; }
  .standing { margin: 0; font-size: 12px; color: $cream-muted; }
</style>
