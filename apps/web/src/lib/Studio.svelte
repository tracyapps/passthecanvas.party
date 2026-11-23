<!--
  The party screen. Everyone starts their own canvas; each round everyone
  paints the canvas in front of them, then all the canvases pass one seat
  clockwise. Three places, one party:
  - the painting table (default): the canvas in front of you this round
  - the 360° room (pick your seat: it sets who you pass to)
  - the gallery, after the reveal: everyone's finished piece in the room
  Host tools (passing order, turn length, start, pass everyone) live in
  "Party setup" and the top bar.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { CANVAS_SHAPES, INITIALS_COLORS, durationText, creditLine, moveInOrder, roundsFor, turnLengthText, type DeviceScreen, type CanvasShape, type LinkRole, type OrderMode, type Piece } from '@ptc/shared';
  import type { PartyConnection } from './party/connection.svelte';
  import { Call } from './call/call.svelte';
  import CallDock from './call/CallDock.svelte';
  import RoomStrip from './room/RoomStrip.svelte';
  import { canPopOut, popOut } from './room/popout';
  import PaintingTable from './canvas/PaintingTable.svelte';
  import StudioPanel from './canvas/StudioPanel.svelte';
  import TimerDial from './ui/TimerDial.svelte';
  import ChatNotepad from './chat/ChatNotepad.svelte';
  import TimeLapse from './canvas/TimeLapse.svelte';
  import PartyRadio from './radio/PartyRadio.svelte';
  import type { GalleryPiece } from './room/leanLayout';
  import TimingControls from './party/TimingControls.svelte';
  import DevicesDialog from './party/DevicesDialog.svelte';
  import LeaveDialog from './party/LeaveDialog.svelte';
  import { accountRequest, accountState } from './account/account.svelte';
  import { studio } from './account/studio/studio.svelte';
  import { partyUrl } from './party/origin';

  let { party, onleave }: { party: PartyConnection; onleave?: () => void } = $props();

  // A party opens in the room: people arrive, find a seat and say hello. The
  // canvas comes out when the host starts the game.
  let view = $state<'paint' | 'room' | 'gallery'>('room');
  let table: PaintingTable | undefined = $state();
  /** People: the room strip (everyone at their seats). On by default on roomy screens. */
  let guestsOpen = $state(innerWidth > 1100);
  /** Where the strip sits: along the top of the table, or in a small movable window. */
  let stripMode = $state<'top' | 'corner' | 'window'>('top');
  /** Closes the pop-out window, while it's open. */
  let closePopOut: (() => void) | null = null;
  /** The room opens turned toward this seat (from a tap on someone in the strip). */
  let focusSpot = $state<string | null>(null);
  let revealOpen = $state(true);
  // The host's setup opens by itself on roomy screens; on a phone it waits in the Menu (This party).
  let setupOpen = $state(innerWidth > 700);
  let timingOpen = $state(false);
  let notesOpen = $state(false);
  let radioOpen = $state(false);
  let devicesOpen = $state(false);
  /** Open the devices dialog straight to one job's link code ("Video and room on my phone"). */
  let devicesStart = $state<LinkRole | null>(null);
  /** The leave / end / hand-off question is showing. */
  let leaveMode = $state<'leave' | 'handoff' | null>(null);
  /** Late joiners (and the reveal) pick a canvas to look at. */
  let watchedId = $state<string | null>(null);
  /** The piece opened in the reveal's detail view. */
  let detailId = $state<string | null>(null);
  const call = new Call();


  let game = $derived(party.state);
  let room = $derived(game?.room ?? 'cream-city');
  let isHost = $derived(party.me?.isHost ?? false);
  let inviteOpen = $state(false);
  let invitedHere = $state<string[]>([]);
  /** This room's party in your studio, when you host it (started or planned there). */
  let plannedHere = $derived(game && isHost ? studio.home?.parties.find((p) => p.roomId === game.partyId && p.hosting) ?? null : null);
  async function inviteFriend(friend: string) {
    if (!plannedHere) return;
    try {
      await accountRequest('community/parties/invite', 'POST', { party: plannedHere.id, friend });
      invitedHere = [...invitedHere, friend];
      party.announcement = 'Invitation sent to their studio.';
    } catch (cause) {
      party.announcement = cause instanceof Error ? cause.message : 'That invitation could not be sent.';
    }
  }
  let me = $derived(party.me);

  // Seat views: the room as seen from your own seat, when one has been rendered
  // (studio/scripts/seat_views.py writes seats/index.json). Otherwise, the middle.
  let seatIds = $state<string[]>([]);
  // Start from the middle of the room: a wide look at everyone. "Your seat" is one tap away.
  let fromSeat = $state(false);
  $effect(() => {
    const url = `/studio/${room}/seats/index.json`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : { seats: [] }))
      .then((data) => (seatIds = (data.seats ?? []).map((seat: { id: string }) => seat.id)))
      .catch(() => (seatIds = []));
  });
  let mySeat = $derived(me?.spotId && seatIds.includes(me.spotId) ? me.spotId : null);
  let roomBase = $derived(mySeat && fromSeat ? `/studio/${room}/seats/${mySeat}` : `/studio/${room}`);

  /** The canvas on your table: yours this round, or the one you chose to watch. */
  let viewId = $derived(party.myCanvasId ?? (game?.phase === 'painting' || game?.phase === 'passing' ? watchedId ?? game.pieces[0]?.id ?? null : null));
  let viewPiece = $derived(party.piece(viewId));
  let canvasKey = $derived(viewId ?? 'lobby');
  let canvasSize = $derived(viewPiece ?? CANVAS_SHAPES[me?.canvasShape ?? 'classic']);

  // Watching a canvas that isn't in front of you: ask the server to follow it.
  let following: string | null = null;
  $effect(() => {
    const target = party.myCanvasId ? null : viewId;
    if (target === following) return;
    following = target;
    party.send({ type: 'watch', canvasId: target });
  });

  // When a canvas's history arrives (a new round, or something you started
  // watching), rebuild it on the table with every turn's own layer.
  let applied: object | null = null;
  $effect(() => {
    const current = table;
    const history = viewId ? party.histories[viewId] : undefined;
    const piece = viewPiece;
    if (!current || !history || !piece || history === applied) return;
    applied = history;
    void current.loadHistory(piece.id, piece.width, piece.height, history.strokes, history.complete, history.baseUrl);
  });

  // Your devices: one holds the canvas (only its strokes count), one holds
  // the call. A device without the canvas mirrors it; one without the call
  // stays out of the video (the call is joined once per artist).
  let holdsCanvas = $derived(party.holds('canvas'));
  let holdsCall = $derived(party.holds('call'));
  let canvasDevice = $derived(party.devices.find((d) => d.canvas)?.label ?? 'other device');
  let callDevice = $derived(party.devices.find((d) => d.call)?.label ?? 'other device');
  // Screen choice is separate from camera/mic and painting ownership.
  let lastScreen = '';
  $effect(() => {
    const device = party.devices.find(device => device.id === party.youDeviceId);
    if (!device) return;
    // A painting-only device (an iPad holding just the canvas) opens on the canvas; everything else opens in the room.
    const screen = device.screen ?? (holdsCanvas && !holdsCall ? 'canvas' : 'room');
    const choice = `${device.id}/${screen}`;
    if (lastScreen === choice) return;
    lastScreen = choice;
    view = screen === 'room' ? 'room' : 'paint';
  });
  // When the game starts, whoever holds the canvas goes to their table.
  let lastPhase: string | null = null;
  $effect(() => {
    const phase = game?.phase ?? null;
    if (phase === lastPhase) return;
    const started = lastPhase === 'lobby' && phase === 'painting';
    lastPhase = phase;
    if (started && holdsCanvas && view === 'room') showScreen('canvas');
  });
  function showScreen(screen: DeviceScreen) {
    view = screen === 'room' ? 'room' : 'paint';
    if (party.youDeviceId) lastScreen = `${party.youDeviceId}/${screen}`;
    party.send({ type: 'setDeviceScreen', screen });
  }
  let lastJob = '';
  $effect(() => {
    if (!party.youDeviceId) return;
    const job = `${holdsCanvas}/${holdsCall}`;
    if (job === lastJob) return;
    const first = lastJob === '';
    lastJob = job;
    if (!first) party.announcement = holdsCanvas && holdsCall ? 'This device handles painting, camera and microphone.' : holdsCanvas ? `You paint here. Camera and microphone are on your ${callDevice}.` : holdsCall ? `Camera and microphone are here. You paint on your ${canvasDevice}.` : 'This device is following along.';
  });

  $effect(() => {
    const current = table;
    if (!current) return;
    party.onStroke = (stroke) => current.applyRemote(stroke);
    party.onPassRequest = () => pass();
    party.onCanvasHandoff = (handoffId) => {
      current.finishStroke();
      party.send({ type: 'canvasHandoffReady', handoffId });
    };
    party.onSnapshotRequest = (round, canvasId) => {
      if (canvasId === viewId) party.send({ type: 'snapshot', round, canvasId, pngDataUrl: current.snapshot() });
    };
  });

  // Join the video call once the party tells us who we are. The member id
  // becomes the LiveKit identity, so tiles line up with guests.
  // Only the device holding the call joins it; handing the call to another
  // device leaves it here.
  $effect(() => {
    const partyId = game?.partyId;
    if (!me || !partyId) return;
    if (holdsCall && call.status === 'off') void call.join(partyId, me.name, me.id, me.presence);
    else if (!holdsCall && call.status !== 'off') call.leave();
  });

  // Camera/avatar changes made on another screen also reach the device with the call.
  let appliedPresence = '';
  $effect(() => {
    if (!holdsCall || call.status !== 'in-call' || !me) { appliedPresence = ''; return; }
    if (appliedPresence === me.presence) return;
    appliedPresence = me.presence;
    void call.setPresence(me.presence);
  });

  onDestroy(() => call.leave());

  // The room shows everyone's camera at their seat, yours included. The call
  // only lists remote guests, so add your own camera when it is on.
  let roomVideos = $derived(
    me && call.status === 'in-call' && call.camOn && call.localVideo
      ? [...call.videos, { identity: me.id, name: me.name, track: call.localVideo, speaking: false }]
      : call.videos
  );

  function leave() {
    call.leave();
    party.leave();
    onleave?.();
  }

  // Opening the notepad clears the unread count; the connection needs to know
  // whether it is open so it only counts (and announces) notes you missed.
  $effect(() => {
    party.chatOpen = notesOpen;
    if (notesOpen) party.unreadChat = 0;
  });

  function whose(piece: Piece | null) {
    if (!piece) return 'your canvas';
    return piece.ownerId === party.youId ? 'your own canvas' : `${piece.ownerName}'s canvas`;
  }

  let waitingCount = $derived(party.stillPainting.length);
  let timerLabel = $derived(
    game?.paused && !game.overtime ? 'Paused'
      : game?.overtime ? (party.isPainting ? "Time's up · finish & pass" : "Time's up")
      : party.isPainting ? 'Painting' : party.myCanvasId ? 'Passed' : 'Watching'
  );
  let canvasLabel = $derived(
    !game || game.phase === 'lobby' ? `Your canvas, ${CANVAS_SHAPES[me?.canvasShape ?? 'classic'].name.toLowerCase()}. The game hasn't started.`
      : game.phase === 'reveal' ? 'All the canvases are finished.'
      : `Round ${game.round} of ${game.totalRounds}: ${whose(viewPiece)}.`
  );
  let waitingNote = $derived(
    !game ? 'Connecting…'
      : game.phase === 'lobby' ? (isHost ? 'Pick your seat in the room and your canvas shape, then start when everyone is here.' : 'Pick your seat in the room and your canvas shape. The host starts the game.')
      : game.phase === 'passing' ? 'Passing the canvases…'
      : game.phase === 'reveal' ? 'All rounds done.'
      : !holdsCanvas && party.isPainting ? `Painting is on your ${canvasDevice}. This screen follows your canvas.`
      : me?.watching ? `You joined after the start, so you're watching ${whose(viewPiece)}.`
      : party.myCanvasId && !party.isPainting ? `Passed. Waiting for ${waitingCount} ${waitingCount === 1 ? 'artist' : 'artists'} to finish.`
      : game.overtime ? "Time's up. Finish your stroke, then pass."
      : 'Painting.'
  );

  /** Painter id → name, including people who have since left. */
  let names = $derived(Object.fromEntries([
    ...(game?.pieces ?? []).flatMap((piece) => piece.turns.map((turn) => [turn.painterId, turn.painterName])),
    ...(game?.members ?? []).map((m) => [m.id, m.name])
  ]));

  function finalUrl(piece: Piece) {
    return [...piece.turns].reverse().find((turn) => turn.url)?.url ?? null;
  }
  function credit(piece: Piece) {
    return creditLine(piece.ownerName, piece.turns.map((turn) => turn.painterName));
  }
  /** Your piece first, then everyone else's around the ring. */
  let revealPieces = $derived([...(game?.pieces ?? [])].sort((a, b) => Number(b.ownerId === party.youId) - Number(a.ownerId === party.youId)));

  /** Everyone's finished piece, for the gallery room. */
  let artwork = $derived.by((): GalleryPiece[] =>
    (game?.pieces ?? []).flatMap((piece) => {
      const url = finalUrl(piece);
      return url ? [{ seed: piece.id, aspect: piece.width / piece.height, url, caption: credit(piece) }] : [];
    })
  );

  function openDetail(piece: Piece) {
    detailId = piece.id;
    party.send({ type: 'watch', canvasId: piece.id }); // its strokes, for the time-lapse
  }

  /** Lobby: the host nudges someone one place earlier or later (makes the order "custom"). */
  function move(id: string, step: -1 | 1) {
    if (!game) return;
    const order = moveInOrder(game.order, id, step);
    if (order === game.order) return;
    party.send({ type: 'setOrder', order });
    party.announcement = `${nameOf(id)} is now number ${order.indexOf(id) + 1} of ${order.length}.`;
  }

  /** Device assignments stay available while looking at either the room or canvas. */
  function openDevices(open: boolean, start: LinkRole | null = null) {
    devicesOpen = open;
    devicesStart = open ? start : null;
    if (open) setupOpen = inviteOpen = timingOpen = false;
  }

  /**
   * Pass: finish any stroke first so its last stamps arrive before the pass.
   * From a device without the canvas, the server asks the canvas device to
   * finish and pass.
   */
  function pass() {
    if (holdsCanvas) table?.finishStroke();
    party.send({ type: 'passNow' });
    if (!holdsCanvas) party.announcement = `Passing from your ${canvasDevice}.`;
  }

  /** Move focus into a dialog when it opens, so keyboard and screen-reader users land in it. */
  function focusOnOpen(node: HTMLElement) {
    node.focus();
  }

  // The invite is just this party's address. Copy it, or select it by hand.
  let inviteUrl = $derived(game ? `${location.origin}${location.pathname}?party=${encodeURIComponent(game.partyId)}` : '');
  let inviteStatus = $state('');
  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      inviteStatus = 'Invite link copied. Paste it to your friends.';
    } catch {
      inviteStatus = 'Copying was blocked. Select the link and copy it yourself.';
    }
    party.announcement = inviteStatus;
  }

  // A planned party's room (/?party=p-…): the host's saved timing and order apply once.
  let appliedPlan = false;
  $effect(() => {
    if (appliedPlan || !game || game.phase !== 'lobby' || !isHost || !accountState.userId) return;
    const planned = studio.home?.parties.find((p) => p.roomId === game.partyId && p.hosting);
    if (!planned) return;
    appliedPlan = true;
    party.send({ type: 'setTiming', timing: $state.snapshot(planned.settings.timing) });
    party.send({ type: 'setOrderMode', mode: planned.settings.orderMode });
  });

  // A saved gallery goes into every signed-in artist's own History & art.
  let recordedArchive: string | null = null;
  $effect(() => {
    const id = game?.archive.id;
    if (!id || id === recordedArchive || !accountState.userId || !studio.home?.profile) return;
    recordedArchive = id;
    const planned = studio.home.parties.find((p) => p.roomId === game!.partyId);
    const title = planned?.title ?? `Party on ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
    void accountRequest('community/galleries', 'POST', { archiveId: id, title: title.slice(0, 80) }).catch(() => {});
  });

  /** Has the clock run at all yet this game? (Round 1, untouched.) */
  let timerNeverRan = $derived(!!game && game.round === 1 && game.secondsLeft === game.turnSeconds);
  function toggleTimer() {
    if (!game) return;
    party.send({ type: 'setPaused', paused: !game.paused });
  }


  function nameOf(id: string) {
    return names[id] ?? 'Guest';
  }

  // The saved gallery (archive): a link anyone can open, made by the host.
  let archiveLink = $derived(game?.archive.id ? `${location.origin}/?archive=${game.archive.id}` : '');
  let deleteLink = $derived(archiveLink && party.archiveDeleteKey ? `${archiveLink}#delete=${party.archiveDeleteKey}` : '');
  let archiveStatus = $state('');
  async function copyText(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      archiveStatus = done;
    } catch {
      archiveStatus = 'Copying was blocked. Select the link and copy it yourself.';
    }
  }
  function seatOf(id: string) {
    return game?.members.find((m) => m.id === id)?.spotId ? '' : ' · no seat yet';
  }
  function closeMenu() {
    document.getElementById('table-actions')?.hidePopover();
  }

  /** Everyone else at the party (for handing off hosting). */
  let others = $derived(game?.members.filter((m) => m.id !== party.youId) ?? []);

  /** The lobby's one line: what you should do now. */
  let lobbyNote = $derived(
    !game ? ''
      : !me?.spotId ? 'Pick a seat in the room. Where you sit sets who you pass to.'
      : isHost ? `You're seated. Start when everyone's here. ${game.order.length} ${game.order.length === 1 ? 'artist' : 'artists'} so far.`
      : `You're seated. Waiting for the host to start · ${turnLengthText(game.turnSeconds)} turns · ${roundsFor(game.order.length, game.timing.laps)} rounds`
  );

  /** Your camera, as the dock shows it: the call's camera when you're in it, otherwise your camera/avatar choice. */
  let cameraOn = $derived(holdsCall && call.status === 'in-call' ? call.camOn : me?.presence === 'camera');
  /**
   * The dock's camera button: camera on or off, and tell the party (others
   * see your avatar while it's off). It never touches your microphone.
   */
  function toggleCamera() {
    const next = cameraOn ? 'avatar' : 'camera';
    appliedPresence = next; // the camera is switched right here, so the presence effect leaves the call alone
    party.send({ type: 'setPresence', presence: next });
    if (holdsCall && call.status === 'in-call' && call.camOn !== (next === 'camera')) void call.toggleCam();
    party.announcement = next === 'camera' ? 'Video on.' : 'Video off. Your avatar is showing.';
  }

  // Becoming the host mid-party (someone handed it to you, or the host left):
  // say so on screen for a few seconds, not just to screen readers.
  let hostToast = $state(false);
  let wasHost: boolean | null = null;
  $effect(() => {
    const now = isHost;
    if (wasHost === false && now) {
      hostToast = true;
      setTimeout(() => (hostToast = false), 7000);
    }
    wasHost = now;
  });

  /**
   * The strip in its own window, on top of everything (Chrome/Edge). Its
   * props are getters, so it stays live as people move and paint.
   */
  async function openStripWindow() {
    if (!game) return;
    closePopOut?.();
    const props = {
      get roomBase() { return `/studio/${room}`; },
      get members() { return game?.members ?? []; },
      get youId() { return party.youId; },
      get videos() { return roomVideos; },
      get looks() { return party.looks; },
      get painting() { return game?.phase === 'painting' ? Object.keys(game.assignments).filter((id) => !game!.passed.includes(id)) : []; },
      get passed() { return game?.phase === 'painting' ? game.passed : []; },
      height: 150,
      onlook: (spotId: string) => { window.focus(); lookAtSeat(spotId); }
    };
    try {
      closePopOut = await popOut(RoomStrip, props, () => {
        closePopOut = null;
        if (stripMode === 'window') stripMode = 'top';
      });
      if (closePopOut) { guestsOpen = true; stripMode = 'window'; }
    } catch {
      party.announcement = 'The browser did not open the window. Try again from the Menu.';
    }
  }
  function setStrip(mode: 'top' | 'corner' | 'hidden') {
    if (stripMode === 'window') closePopOut?.();
    guestsOpen = mode !== 'hidden';
    if (mode !== 'hidden') stripMode = mode;
  }
  onDestroy(() => closePopOut?.());

  /** Tap someone in the strip: open the room (from the middle) turned toward their seat. */
  function lookAtSeat(spotId: string) {
    focusSpot = spotId;
    fromSeat = false;
    showScreen('room');
  }

  function handOff(memberId: string, thenLeave: boolean) {
    party.send({ type: 'makeHost', memberId });
    leaveMode = null;
    if (thenLeave) leave();
    else party.announcement = `${nameOf(memberId)} is the host now.`;
  }

  function endParty() {
    leaveMode = null;
    call.leave();
    party.send({ type: 'endParty' });
  }
  const ORDER_LABELS: Record<OrderMode, string> = { seats: 'By seat, clockwise', random: 'Random circle', custom: 'Custom' };
</script>


<div class="studio">
  <!-- One heading names the page for screen readers; the party strip shows the same name visually. -->
  <header class="sr-only"><h1>Pass the Canvas party{game ? `: ${game.partyId}` : ''}. {view === 'room' ? 'The room' : view === 'gallery' ? 'The gallery' : 'Your painting table'}</h1></header>

  <!--
    The party's three shelves (see docs/UX-AUDIT.md):
    - Top bar = the game: where you are · what's happening · your one next step.
    - Dock = you and your people (CallDock).
    - Menu = occasional things, same order everywhere, Leave last.
    The bar snippets are shared by the room view and the painting table.
  -->
  {#snippet barPlace()}
    {#if game}
      <p class="tape" title="Party name">{game.partyId}</p>
      <div class="where" role="group" aria-label="Where you are">
        <button type="button" aria-pressed={view === 'room'} onclick={() => showScreen('room')}>Room</button>
        <button type="button" aria-pressed={view === 'paint'} onclick={() => showScreen('canvas')}>Canvas</button>
      </div>
    {/if}
  {/snippet}

  {#snippet barStatus()}
    {#if game}
      {#if game.phase === 'lobby'}
        <p class="note" role="status">{lobbyNote}</p>
        <label class="inline">Your canvas
          <select value={me?.canvasShape ?? 'classic'} onchange={(event) => party.send({ type: 'setMyCanvas', shape: event.currentTarget.value as CanvasShape })}>
            {#each Object.entries(CANVAS_SHAPES) as [id, shape] (id)}<option value={id}>{shape.name}</option>{/each}
          </select>
        </label>
      {:else if game.phase === 'painting' || game.phase === 'passing'}
        <p class="round">Round <strong>{game.round}</strong> of {game.totalRounds}<span class="whose">{whose(viewPiece)}</span></p>
        <TimerDial secondsLeft={game.secondsLeft} totalSeconds={game.turnSeconds} label={timerLabel} />
        {#if isHost && game.phase === 'painting' && !game.overtime && !timerNeverRan}
          <!-- Pause and resume stay one tap away for the host, quietly beside the clock. -->
          <button type="button" class="quiet" onclick={toggleTimer}>{game.paused ? 'Resume' : 'Pause'}<span class="sr-only"> the timer</span></button>
        {:else if !isHost && game.paused && game.phase === 'painting' && !game.overtime}
          <p class="note wide-only">{timerNeverRan ? 'The host starts the timer soon. You can paint now.' : 'The host paused the timer.'}</p>
        {/if}
        {#if game.plannedEndAt}<p class="note wide-only">Wraps up around {new Date(game.plannedEndAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</p>{/if}
        {#if me?.watching && game.pieces.length}
          <label class="inline">Watching
            <select value={viewId} onchange={(event) => (watchedId = event.currentTarget.value)}>
              {#each game.pieces as piece (piece.id)}<option value={piece.id}>{piece.ownerName}'s canvas</option>{/each}
            </select>
          </label>
        {/if}
      {:else if game.phase === 'reveal'}
        <p class="note">All rounds done. Here's what you made.</p>
      {/if}
    {/if}
  {/snippet}

  {#snippet barAction()}
    <!-- One main button at a time, chosen by the moment. -->
    {#if game}
      {#if game.phase === 'lobby'}
        {#if !me?.spotId && view !== 'room'}
          <button type="button" class="primary" onclick={() => showScreen('room')}>Pick a seat</button>
        {:else if isHost && me?.spotId}
          <button type="button" class="primary" onclick={() => party.send({ type: 'start' })}>Start the game</button>
        {/if}
      {:else if game.phase === 'painting'}
        {#if isHost && game.paused && timerNeverRan && !game.overtime}
          <!-- The game starts paused: the host starts the clock when everyone's ready. -->
          <button type="button" class="primary" onclick={toggleTimer}>Start the timer</button>
          {#if party.isPainting}<button type="button" class="secondary" onclick={pass}>Pass the canvas</button>{/if}
        {:else if party.isPainting}
          <button type="button" class="primary" class:nudge={game.overtime} onclick={pass}>Pass the canvas</button>
        {:else if party.myCanvasId}
          <p class="note" role="status">Waiting for {waitingCount} {waitingCount === 1 ? 'artist' : 'artists'}</p>
        {/if}
        {#if isHost && waitingCount > 0 && (game.overtime || !party.isPainting)}
          <button type="button" class="secondary" onclick={() => party.send({ type: 'passEveryone' })}>Pass everyone on</button>
        {/if}
      {:else if game.phase === 'reveal'}
        <button type="button" class="primary" onclick={() => { showScreen('canvas'); revealOpen = true; }}>See the finished pieces</button>
      {/if}
    {/if}
  {/snippet}

  {#snippet partyMenu()}
    {#if game}
      <div class="menu-group">
        <h2>This party</h2>
        {#if isHost && game.phase === 'lobby'}<button type="button" onclick={() => { setupOpen = true; closeMenu(); }}>Party setup…</button>{/if}
        {#if isHost && (game.phase === 'painting' || game.phase === 'passing')}<button type="button" onclick={() => { timingOpen = true; closeMenu(); }}>Timing…</button>{/if}
        <button type="button" onclick={() => { inviteOpen = true; closeMenu(); }}>Invite people…</button>
        {#if artwork.length}<button type="button" onclick={() => { view = 'gallery'; closeMenu(); }}>Open the gallery</button>{/if}
        {#if isHost && others.some((m) => !m.away)}<button type="button" onclick={() => { leaveMode = 'handoff'; closeMenu(); }}>Hand off hosting…</button>{/if}
      </div>
    {/if}
  {/snippet}

  {#snippet roomStrip(height: number)}
    {#if game}
      <RoomStrip roomBase={`/studio/${room}`} members={game.members} youId={party.youId} videos={roomVideos} looks={party.looks}
        painting={game.phase === 'painting' ? Object.keys(game.assignments).filter((id) => !game.passed.includes(id)) : []}
        passed={game.phase === 'painting' ? game.passed : []}
        {height} onlook={lookAtSeat} />
    {/if}
  {/snippet}
  {#snippet topStrip()}{@render roomStrip(innerWidth < 700 ? 88 : 120)}{/snippet}

  {#snippet partyViewMenu()}
    <fieldset class="menu-choice">
      <legend>People (the room strip)</legend>
      <label><input type="radio" name="strip" checked={guestsOpen && stripMode === 'top'} onchange={() => setStrip('top')} /> Along the top</label>
      <label><input type="radio" name="strip" checked={guestsOpen && stripMode === 'corner'} onchange={() => setStrip('corner')} /> In a small window</label>
      {#if canPopOut()}<label><input type="radio" name="strip" checked={guestsOpen && stripMode === 'window'} onchange={() => { closeMenu(); void openStripWindow(); }} /> In its own window, on top of everything</label>{/if}
      <label><input type="radio" name="strip" checked={!guestsOpen} onchange={() => setStrip('hidden')} /> Hidden</label>
    </fieldset>
  {/snippet}

  {#snippet partyDevicesMenu()}
    <div class="menu-group">
      <h2>Devices</h2>
      <button type="button" onclick={() => { openDevices(true, 'room'); closeMenu(); }}>Video and room on my phone…</button>
      <button type="button" onclick={() => { openDevices(true, 'canvas'); closeMenu(); }}>Paint on a tablet…</button>
      <button type="button" onclick={() => { openDevices(true); closeMenu(); }}>All my devices…</button>
      {#if holdsCall && call.status === 'in-call'}
        <label class="menu-check"><input type="checkbox" checked={call.saveData} onchange={(event) => call.setSaveData(event.currentTarget.checked)} /> Save data: hide guests' video, keep their voices</label>
      {/if}
    </div>
  {/snippet}

  {#snippet partyMenuEnd()}
    <button type="button" onclick={() => { leaveMode = 'leave'; closeMenu(); }}>{isHost ? 'Leave or end the party…' : 'Leave the party…'}</button>
  {/snippet}

  {#if view === 'gallery' && game}
    <!-- Loaded only when opened: the gallery shares the 360° viewer. -->
    {#await import('./room/Gallery.svelte')}
      <p class="loading">Hanging the artwork…</p>
    {:then { default: Gallery }}
      <Gallery {room} {artwork} onback={() => { view = 'paint'; revealOpen = true; }}
        onpiece={(seed) => { const piece = party.piece(seed); if (piece) { view = 'paint'; revealOpen = true; openDetail(piece); } }}
        partyMode={game.galleryMode} onpartymode={isHost ? (mode) => party.send({ type: 'setGalleryMode', mode }) : undefined} />
    {/await}
  {:else if view === 'room'}
    <!-- The painting table (hidden now) has its own <main>; the room is this view's main area. -->
    <main class="room-main">
      {#if game}
        <header class="room-bar">
          <div class="bar-place">{@render barPlace()}</div>
          <div class="bar-status">{@render barStatus()}</div>
          <div class="bar-action">{@render barAction()}<button type="button" class="menu-button" popovertarget="table-actions" aria-label="Menu">Menu</button></div>
        </header>
      {/if}
    <!-- Loaded only when opened: the 360° viewer (three.js) is the heaviest part of the app. -->
    {#await import('./room/RoomView.svelte')}
      <p class="loading">Opening the room…</p>
    {:then { default: RoomView }}
      {#if mySeat}
        <!-- Where you look from: a quiet switch, not a main action. -->
        <div class="viewpoint" role="group" aria-label="Look from">
          <button type="button" aria-pressed={fromSeat} onclick={() => (fromSeat = true)}>Your seat</button>
          <button type="button" aria-pressed={!fromSeat} onclick={() => (fromSeat = false)}>Middle of the room</button>
        </div>
      {/if}
      <!-- A new viewpoint is a new panorama: rebuild the viewer for it. -->
      {#key roomBase}
        <RoomView
          panorama={`${roomBase}/panorama.webp`}
          spotsUrl={`${roomBase}/spots.json`}
          members={game?.members ?? []}
          youId={party.youId}
          videos={roomVideos}
          looks={party.looks}
          onTakeSpot={(spotId) => party.send({ type: 'takeSpot', spotId })}
          focus={focusSpot}
        />
      {/key}
    {/await}
    </main>
  {/if}

  <!-- The table stays mounted in the room and gallery too, so the canvas keeps
       its layers; it is just hidden. -->
  {#if game && party.youId}
    <!-- Not hidden in the room: the Menu and the panels (notes, radio, invite) work there too.
         The table itself hides its own main area when you're in the room. -->
    <div class="table" hidden={view === 'gallery'}>
      <PaintingTable
        bind:this={table}
        canDraw={party.isPainting && holdsCanvas}
        active={view === 'paint'}
        painterId={party.youId}
        round={game.round}
        {canvasKey}
        {canvasSize}
        label={canvasLabel}
        {waitingNote}
        onstroke={(stroke) => party.send({ type: 'stroke', stroke })}
        place={barPlace}
        partyBar={barStatus}
        action={barAction}
        banner={guestsOpen && stripMode === 'top' ? topStrip : undefined}
        menu={partyMenu}
        viewMenu={partyViewMenu}
        devicesMenu={partyDevicesMenu}
        menuEnd={partyMenuEnd}
      />

      {#if inviteOpen}
        <!-- Invite people, any time: the room link for anyone, and (for a signed-in host) friends' studios. -->
        <StudioPanel title="Invite people" label="invite people" dock="palette" tuckable onclose={() => (inviteOpen = false)}>
          <div class="setup">
            <label>Party link
              <input type="text" readonly value={inviteUrl} onfocus={(event) => event.currentTarget.select()} />
            </label>
            <button type="button" onclick={copyInvite}>Copy link</button>
            {#if inviteStatus}<p class="hint" role="status">{inviteStatus}</p>{/if}
            <p class="hint">Send it any way you like: text, email, chat. Anyone with the link can join.</p>
            {#if plannedHere && studio.home?.friends.length}
              <fieldset class="modes">
                <legend>Invite friends to their studio</legend>
                {#each studio.home.friends as friend (friend.id)}
                  <label class="friend">
                    <span>{friend.name}</span>
                    {#if invitedHere.includes(friend.id)}<span class="hint">Invited</span>
                    {:else}<button type="button" onclick={() => inviteFriend(friend.id)}>Invite</button>{/if}
                  </label>
                {/each}
              </fieldset>
            {:else if accountState.userId && !plannedHere && isHost}
              <p class="hint">Started from your studio (Start a party now), you can also send invitations straight to friends.</p>
            {/if}
          </div>
        </StudioPanel>
      {/if}

      {#if isHost && timingOpen && (game.phase === 'painting' || game.phase === 'passing')}
        <StudioPanel title="Timing" label="party timing" dock="palette" tuckable onclose={() => (timingOpen = false)}>
          <TimingControls {party} {game} />
        </StudioPanel>
      {/if}

      {#if game.phase === 'lobby' && isHost && setupOpen}
        <!-- Host tools: everything that has to be settled before the first round. -->
        <StudioPanel title="Party setup" label="party setup" dock="palette" tuckable onclose={() => (setupOpen = false)}>
          <div class="setup">
            <TimingControls {party} {game} />
            <p class="hint">
              Everyone paints every canvas; each owner paints the first and last layer.
              When the timer reaches zero, painters finish their stroke and pass. Nothing is cut off.
            </p>
            <fieldset class="modes">
              <legend>Passing order</legend>
              {#each ['seats', 'random', 'custom'] as const as mode (mode)}
                <label><input type="radio" name="order-mode" checked={game.orderMode === mode} disabled={mode === 'custom' && game.orderMode !== 'custom'} onchange={() => party.send({ type: 'setOrderMode', mode })} /> {ORDER_LABELS[mode]}</label>
              {/each}
            </fieldset>
            <p class="hint">Canvases pass to the next person on the list (to your left around the room). The last person passes back to the first.{game.orderMode === 'random' ? ' The circle is shuffled once, so everyone still paints every canvas.' : ''} Moving someone makes the order custom.</p>
            <ol class="order" aria-label="Passing order">
              {#each game.order as id, index (id)}
                <li>
                  <span class="place" aria-hidden="true">{index + 1}</span>
                  <span class="name">{nameOf(id)}{id === party.youId ? ' (you)' : ''}<small>{seatOf(id)}</small></span>
                  <button type="button" aria-label={`Move ${nameOf(id)} earlier`} disabled={index === 0} onclick={() => move(id, -1)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
                  </button>
                  <button type="button" aria-label={`Move ${nameOf(id)} later`} disabled={index === game.order.length - 1} onclick={() => move(id, 1)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                </li>
              {/each}
            </ol>
            <button type="button" onclick={() => (inviteOpen = true)}>Invite people…</button>
            <button type="button" class="primary" onclick={() => party.send({ type: 'start' })}>Start the game</button>
          </div>
        </StudioPanel>
      {/if}

      {#if notesOpen}
        <StudioPanel title="Notepad" label="party notes" dock="notes" tuckable onclose={() => (notesOpen = false)}>
          <ChatNotepad {party} />
        </StudioPanel>
      {/if}

      <PartyRadio {party} open={radioOpen} onclose={() => (radioOpen = false)} />

      {#if guestsOpen && stripMode === 'corner' && view === 'paint'}
        <!-- The strip in a small window you can move anywhere (picture-in-picture style). -->
        <StudioPanel title="Around the room" label="people around the room" dock="guests" tuckable onclose={() => (guestsOpen = false)}>
          <div class="corner-strip">{@render roomStrip(64)}</div>
        </StudioPanel>
      {/if}
    </div>
  {:else}
    <p class="loading">Pulling up a chair…</p>
  {/if}

  {#if devicesOpen && game}
    <DevicesDialog {party} partyId={game.partyId} start={devicesStart} onclose={() => openDevices(false)} />
  {/if}

  {#if leaveMode && game}
    <LeaveDialog mode={leaveMode} {isHost} {others} otherDevices={party.devices.length > 1}
      onleave={() => { leaveMode = null; leave(); }} onend={endParty} onhandoff={handOff} onclose={() => (leaveMode = null)} />
  {/if}

  {#if view !== 'gallery'}
    <CallDock {call} {cameraOn} onCamera={toggleCamera}
      peopleOn={guestsOpen} onPeople={() => setStrip(guestsOpen ? 'hidden' : stripMode === 'window' ? 'top' : stripMode)}
      notesOn={notesOpen} unread={party.unreadChat} onNotes={() => (notesOpen = !notesOpen)}
      radioOn={radioOpen} radioPlaying={!!game?.radio?.playing} onRadio={() => (radioOpen = !radioOpen)}
      onLeave={() => (leaveMode = 'leave')} elsewhere={holdsCall ? null : callDevice} onDevices={() => openDevices(true)} />
  {/if}

  {#if game?.phase === 'passing'}
    <div class="pass" role="alertdialog" aria-labelledby="pass-title">
      <div class="card">
        <p class="hand">Round {game.round} done!</p>
        <h2 id="pass-title">{game.round >= game.totalRounds ? 'Bringing the canvases home' : 'Pass to your left'}</h2>
      </div>
    </div>
  {/if}

  {#if game?.phase === 'reveal' && revealOpen && view === 'paint'}
    {@const detail = party.piece(detailId)}
    <div class="pass" role="dialog" aria-modal="true" aria-labelledby="reveal-title">
      <div class="card reveal" tabindex="-1" use:focusOnOpen>
        {#if detail}
          {@const history = party.histories[detail.id]}
          <button type="button" class="plain back" onclick={() => (detailId = null)}>All the pieces</button>
          <h2 id="reveal-title">{detail.ownerId === party.youId ? 'Your piece' : `${detail.ownerName}'s piece`}</h2>
          <p class="credit">{credit(detail)}</p>
          {#if history?.complete && history.strokes.length}
            {#key history}
              <TimeLapse strokes={history.strokes} width={detail.width} height={detail.height} {names} turns={detail.turns} />
            {/key}
          {:else if finalUrl(detail)}
            <img src={partyUrl(finalUrl(detail) ?? '')} alt={`Finished piece: ${credit(detail)}`} />
          {:else}
            <p>Loading the piece…</p>
          {/if}
          <div class="reveal-actions">
            {#if finalUrl(detail)}<a href={partyUrl(finalUrl(detail)!)} download={`pass-the-canvas-${detail.ownerName}.png`}>Download full size</a>{/if}
          </div>
        {:else}
          <h2 id="reveal-title">You made {revealPieces.length === 1 ? 'this' : 'these'} together.</h2>
          <ul class="pieces">
            {#each revealPieces as piece (piece.id)}
              <li>
                <button type="button" class="piece" onclick={() => openDetail(piece)} aria-label={`Open ${piece.ownerName}'s piece: ${credit(piece)}`}>
                  {#if finalUrl(piece)}<img src={partyUrl(finalUrl(piece)!)} alt="" />{:else}<span class="saving">Saving…</span>{/if}
                  <span class="owner">{piece.ownerId === party.youId ? 'Yours' : piece.ownerName}</span>
                </button>
                <p class="credit">{credit(piece)}</p>
              </li>
            {/each}
          </ul>
          {#if game}
            <section class="keep" aria-labelledby="keep-title">
              <h3 id="keep-title">Keep tonight's gallery</h3>
              {#if game.archive.id}
                <p>Saved. Anyone with this link can see the pieces, everyone's names and the time-lapses.</p>
                <div class="link-row">
                  <input type="text" readonly value={archiveLink} aria-label="Gallery link" onfocus={(e) => e.currentTarget.select()} />
                  <button type="button" class="dark" onclick={() => copyText(archiveLink, 'Gallery link copied.')}>Copy link</button>
                </div>
                {#if deleteLink}
                  <p class="hint">Your private delete link. Keep it to yourself; it's shown only to you, only now.</p>
                  <div class="link-row">
                    <input type="text" readonly value={deleteLink} aria-label="Private delete link" onfocus={(e) => e.currentTarget.select()} />
                    <button type="button" class="plain" onclick={() => copyText(deleteLink, 'Delete link copied. Keep it somewhere safe.')}>Copy</button>
                  </div>
                {/if}
                {#if archiveStatus}<p class="hint" role="status">{archiveStatus}</p>{/if}
              {:else if !game.archive.available}
                <p class="hint">Saving galleries isn't switched on for this party server yet.</p>
              {:else if me?.isHost}
                <p class="hint">Saves the finished pieces, the artists' names and the time-lapses behind a link you can share. Never video, audio or notes. You'll get a private link to delete it any time.</p>
                <button type="button" class="dark" disabled={game.archive.saving} onclick={() => party.send({ type: 'saveArchive' })}>
                  {game.archive.saving ? 'Saving…' : 'Save a shareable gallery'}
                </button>
                {#if game.archive.error}<p class="hint" role="alert">{game.archive.error}</p>{/if}
              {:else}
                <p class="hint">{game.archive.saving ? 'The host is saving a shareable gallery…' : 'The host can save a shareable gallery of these pieces.'}</p>
              {/if}
            </section>
          {/if}
        {/if}
        <div class="reveal-actions">
          {#if artwork.length}<button type="button" class="dark" onclick={() => (view = 'gallery')}>Hang them in the gallery</button>{/if}
          <button type="button" class="plain" onclick={() => (revealOpen = false)}>Back to the table</button>
        </div>
      </div>
    </div>
  {/if}

  {#if hostToast}
    <p class="toast" aria-hidden="true">You're the host now. Party tools are in the Menu, under This party.</p>
  {/if}

  {#if party.reconnecting}
    <p class="reconnecting" role="status">Connection lost. Reconnecting… your seat and canvas are saved.</p>
  {/if}
  <div class="sr-only" aria-live="polite">{party.announcement}</div>
</div>


<style lang="scss">
  @use '../styles/tokens' as *;
  @use '../styles/mixins' as *;

  .studio {
    @include walnut-table;
    min-height: 100dvh;
  }

  .room-main { position: relative; }
  @media (max-width: 700px) {
    .room-bar { flex-wrap: wrap; gap: 6px 8px; padding: 6px 8px; }
    .bar-status { order: 5; flex: 1 0 100%; justify-content: flex-start; flex-wrap: wrap; }
    :global(.bar-place) .tape { display: none; }
    .where button { padding: 0 0.625rem; }
    .viewpoint { top: auto; bottom: 5.5rem; }
  }
  /* The room's top bar: the same three parts as the painting table's. */
  .room-bar {
    position: relative;
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 0.5rem 1.25rem;
    min-height: 72px;
    padding: 0.625rem 1.25rem;
    color: $cream;
    background: #0c0806ed;
  }
  .bar-place, .bar-action { flex: 0 1 auto; min-width: 0; display: flex; align-items: center; gap: 0.625rem; }
  .bar-status { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 0.75rem; }
  .bar-action { margin-left: auto; justify-content: flex-end; }
  .menu-button {
    min-height: $tap-min;
    padding: 0 1rem;
    border: 1px solid #9d8c67;
    border-radius: 4px;
    background: #1c150fe8;
    color: $cream;
    font: inherit;
    font-size: 0.875rem;
  }

  /* Room | Canvas: where you are, and the way to the other place. */
  .where {
    display: inline-flex;
    padding: 3px;
    border-radius: $radius-pill;
    background: #1c150f;
    border: 1px solid #9d8c67;

    button {
      min-height: $tap-min;
      padding: 0 0.875rem;
      border: 0;
      border-radius: $radius-pill;
      background: transparent;
      color: $cream;
      font: inherit;
      font-size: 0.875rem;
      cursor: pointer;

      &[aria-pressed='true'] {
        background: $tape;
        color: $walnut-900;
        font-weight: 700;
      }
    }
  }

  /* A secondary step beside the main one (Pass everyone on, Pass while the clock waits). */
  .secondary {
    min-height: $tap-min;
    padding: 0 0.875rem;
    border: 1px solid #9d8c67;
    border-radius: $radius-pill;
    background: transparent;
    color: $cream;
    font: inherit;
    font-size: 0.875rem;
  }
  /* Small and quiet, next to what it changes (Pause beside the timer). */
  .quiet {
    min-height: $tap-min;
    padding: 0 0.75rem;
    border: 1px solid #5d4d35;
    border-radius: 4px;
    background: transparent;
    color: $cream;
    font: inherit;
    font-size: 0.8125rem;
  }
  .where button:focus-visible, .secondary:focus-visible, .quiet:focus-visible, .menu-button:focus-visible, .primary:focus-visible {
    outline: 3px solid $focus;
    outline-offset: 2px;
  }
  .corner-strip { width: min(29rem, calc(100vw - 48px)); }
  .menu-choice { margin: 4px 0 6px; padding: 0; border: 0; font-size: 13px; }
  .menu-choice legend { margin-bottom: 4px; color: #e8ddcc; }
  .menu-choice label { display: flex; align-items: center; gap: 8px; min-height: 40px; }
  .menu-choice input { width: 18px; height: 18px; accent-color: #eee935; }
  .menu-check { display: flex; align-items: flex-start; gap: 8px; min-height: 44px; padding-top: 10px; font-size: 13px; line-height: 1.4; }
  .menu-check input { width: 18px; height: 18px; flex: none; accent-color: #eee935; }

  /* Look from your seat or the middle: floats over the room, quieter than any action. */
  .viewpoint {
    position: absolute;
    z-index: 5;
    top: calc(72px + 0.75rem);
    left: 0.75rem;
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: 6px;
    background: rgb(24 16 11 / 0.82);

    button {
      min-height: $tap-min;
      padding: 0 0.75rem;
      border: 1px solid transparent;
      border-radius: 4px;
      background: transparent;
      color: $cream;
      font: inherit;
      font-size: 0.8125rem;

      &[aria-pressed='true'] {
        border-color: $tape;
        font-weight: 700;
      }
      &:focus-visible { outline: 3px solid $focus; outline-offset: 2px; }
    }
  }

  .table[hidden] {
    display: none;
  }
  .toast {
    position: fixed;
    top: 5.5rem;
    left: 50%;
    translate: -50% 0;
    z-index: 45;
    margin: 0;
    padding: 0.75rem 1.25rem;
    border-radius: 6px;
    background: $tape;
    color: $walnut-900;
    font-weight: 700;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.4);
  }
  .reconnecting {
    position: fixed;
    top: 0.75rem;
    left: 50%;
    translate: -50% 0;
    z-index: 40;
    margin: 0;
    padding: 0.625rem 1rem;
    border-radius: $radius-pill;
    background: $cream;
    color: $walnut-900;
    font-weight: 700;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.4);
  }

  .loading {
    margin: 0;
    padding: 2rem;
  }

  .tape {
    @include tape-label;
    margin: 0;
    font-size: 1.25rem;
  }

  .round,
  .note {
    margin: 0;
  }
  .round { white-space: nowrap; }
  /* Extra context that drops away first when the bar gets tight. */
  @media (max-width: 1200px) {
    .wide-only { display: none; }
  }

  .note {
    font-size: 0.875rem;
    color: $cream-muted;
  }


  .primary {
    min-height: $tap-min;
    padding: 0 1.125rem;
    border: 0;
    border-radius: $radius-pill;
    background: $cream;
    color: $walnut-900;
    font-weight: 700;
  }

  // A row of small tiles across the top-right, above the brush rail.
  .setup {
    display: grid;
    gap: 0.75rem;

    label {
      display: grid;
      gap: 0.25rem;
      font-size: 0.875rem;
      font-weight: 700;
    }
    select {
      min-height: $tap-min;
      font: inherit;
      font-weight: 400;
      color: $cream;
      background: #1c150f;
      border: 1px solid #9d8c67;
      border-radius: 4px;
      padding: 0 0.5rem;
    }
    input {
      min-height: $tap-min;
      padding: 0 0.5rem;
      font: inherit;
      font-weight: 400;
      color: $cream;
      background: #17100c;
      border: 1px solid #9d8c67;
      border-radius: 4px;
    }
    > button:not(.primary) {
      min-height: $tap-min;
      border: 1px solid #9d8c67;
      border-radius: 4px;
      background: transparent;
      color: $cream;
    }
    .hint {
      margin: 0;
      font-size: 0.8125rem;
      color: $cream-muted;
    }
  }

  .order {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 0.25rem;

    li {
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }
    .place {
      width: 1.5rem;
      font-weight: 700;
      color: $cream-muted;
    }
    .name {
      flex: 1;

      small {
        color: $cream-muted;
      }
    }
    button {
      width: $tap-min;
      min-height: $tap-min;
      display: grid;
      place-items: center;
      border: 1px solid #84714e;
      border-radius: 4px;
      background: transparent;
      color: $cream;

      &:disabled {
        opacity: 0.35;
      }
    }
    svg {
      width: 1.25rem;
      height: 1.25rem;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
  }

  // At zero the pass button gently draws the eye; no alarm, no motion if reduced.
  .nudge {
    box-shadow: 0 0 0 3px $cadmium-orange;

    @media (prefers-reduced-motion: no-preference) {
      animation: nudge 2.4s ease-in-out infinite;
    }
  }

  @keyframes nudge {
    50% {
      box-shadow: 0 0 0 6px rgb(232 116 42 / 0.45);
    }
  }

  .pass {
    position: fixed;
    inset: 0;
    z-index: 60;
    overflow-y: auto; // a tall reveal scrolls inside, the page never does
    overscroll-behavior: contain;
    display: grid;
    place-items: center;
    padding: 1.25rem;
    background: rgb(20 13 9 / 0.72);

    .card {
      max-width: 32rem;

      &.reveal {
        max-width: min(46rem, 100%);
        transform: none;
      }
      &:focus {
        outline: none;
      }
      max-height: calc(100dvh - 2.5rem);
      overflow: auto;
      padding: 1.75rem 2rem;
      background: $paper;
      color: $walnut-900;
      transform: rotate(-1deg);
      box-shadow: 0 30px 60px rgb(0 0 0 / 0.55);
    }
    .hand {
      margin: 0;
      font-family: $font-hand;
      font-size: 1.875rem;
      color: #8a3b12;
    }
    h2 {
      margin: 0.25rem 0 1rem;
      font-size: 2rem;
    }
    img {
      display: block;
      width: 100%;
      margin-bottom: 1rem;
    }
    a {
      color: $walnut-900;
      font-weight: 700;
    }
  }

  .credit {
    margin: 0.25rem 0 0.75rem;
    font-size: 0.9375rem;
  }

  .back {
    min-height: $tap-min;
    margin-bottom: 0.5rem;
    padding: 0 0.5rem;
    border: 0;
    background: transparent;
    color: $walnut-900;
    text-decoration: underline;
  }

  .pieces {
    list-style: none;
    margin: 0 0 1rem;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    gap: 1rem;

    .credit {
      font-size: 0.8125rem;
    }
  }

  .piece {
    width: 100%;
    display: grid;
    gap: 0.375rem;
    padding: 0;
    border: 0;
    background: transparent;
    color: $walnut-900;
    text-align: left;
    cursor: pointer;

    img {
      width: 100%;
      aspect-ratio: 4 / 3;
      object-fit: contain;
      margin: 0;
      background: #e1dfda;
      border: 8px solid #6b4426;
    }
    .saving {
      display: grid;
      place-items: center;
      aspect-ratio: 4 / 3;
      background: #e1dfda;
    }
    .owner {
      font-weight: 700;
    }
    &:focus-visible {
      outline: 3px solid $focus;
      outline-offset: 2px;
    }
  }

  .inline {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;

    select {
      min-height: $tap-min;
      font: inherit;
      color: $cream;
      background: #1c150f;
      border: 1px solid #9d8c67;
      border-radius: 4px;
    }
  }

  .whose {
    display: block;
    white-space: nowrap;
    font-size: 0.8125rem;
    color: $cream-muted;
  }

  .modes {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.25rem;

    legend {
      font-weight: 700;
      font-size: 0.875rem;
      margin-bottom: 0.25rem;
    }
    label {
      display: flex;
      flex-direction: row;
      align-items: center;
      gap: 0.5rem;
      min-height: $tap-min;
      font-weight: 400;
    }
    input {
      width: 1.125rem;
      height: 1.125rem;
      accent-color: $cadmium-orange;
    }
  }


  .reveal-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1rem;

    button,
    a {
      min-height: $tap-min;
      display: inline-flex;
      align-items: center;
    }
    .dark {
      padding: 0 1.125rem;
      border: 0;
      border-radius: $radius-pill;
      background: $walnut-900;
      color: $cream;
      font-weight: 700;
    }
    .plain {
      padding: 0 0.5rem;
      border: 0;
      background: transparent;
      color: $walnut-900;
      text-decoration: underline;
    }
  }

  // Keep tonight's gallery (archive), under the pieces in the reveal.
  .keep {
    margin: 1rem 0;
    padding: 1rem;
    border: 1px dashed #b9a483;
    border-radius: $radius-sm;
    color: $walnut-900;

    h3 {
      margin: 0 0 0.5rem;
      font-size: 1.0625rem;
    }
    p {
      margin: 0 0 0.75rem;
    }
    .hint {
      font-size: 0.9375rem;
    }
    .link-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
    }
    input {
      flex: 1 1 16rem;
      min-height: $tap-min;
      padding: 0 0.75rem;
      border: 1px solid #b9a483;
      border-radius: $radius-sm;
      background: #fffaf0;
      color: $walnut-900;
    }
    button {
      min-height: $tap-min;
      padding: 0 1.125rem;
      border-radius: $radius-pill;
      font-weight: 700;
    }
    .dark {
      border: 0;
      background: $walnut-900;
      color: $cream;
      &:disabled {
        opacity: 0.6;
      }
    }
    .plain {
      border: 1px solid #b9a483;
      background: transparent;
      color: $walnut-900;
    }
    button:focus-visible,
    input:focus-visible {
      outline: 3px solid $focus;
      outline-offset: 2px;
    }
  }
</style>
