# UX pass, round 1: what changed (Nov 23, 2026)

Overnight work on the plan in [UX-AUDIT.md](UX-AUDIT.md). Everything is in
the working tree on `main`, **not committed**. Review, then commit or push when
you're ready.

`npm run check` passes with 0 errors and 0 warnings. `npm test` passes 187
tests, including 3 new server tests. `npm run build` passes. Clicked through
locally with two windows: a host and a guest, at 1440px and 375px wide.

## The rule we built to

- **Top bar = the game:** where you are, what's happening, and one main button.
- **Dock = you and your people.**
- **Menu = occasional things,** in the same order everywhere, with Leave last.

## What changed, by purpose

### Never get stuck
- **Leaving asks first, like a video call** (`party/LeaveDialog.svelte`).
  - Guest: **Leave the party** / **Stay**.
  - Host with people here: **End the party for everyone** / **Leave and choose a new host** / **Stay**.
  - Host alone: **Leave and close the party** / **Stay**.
  - Keyboard focus starts on **Stay**, and Escape means Stay.
- **Hand off hosting without leaving:** Menu → This party → Hand off hosting…
- **The new host is told:** an on-screen note plus a screen-reader announcement ("You're the host now…").
- **Goodbye screen** (`party/PartyExit.svelte`). After you leave: **Go back in** / **Your studio** / **Home**. When the host ends it: "Maya ended the party." (or "You ended the party.").
- **Ways back out of entry screens:** the join form has "Not now, take me home" (or "back to your studio"), and the practice table's first "Choose your canvas" box has **Back home** (or **Back to your studio**).
- **Protocol** (in `packages/shared` first, then the server and the web app):
  - `makeHost` and `endParty`, host only.
  - Server message `ended`.
  - Tests cover handoff, the host-only guard, and ending the party.

### Know where you are and what's next (top bar)
- **Left:** the party name tape and a labeled **Room | Canvas** switch. The globe is gone.
- **Middle:** the round, the timer and whose canvas it is. In the lobby, a one-line "what to do now" and your canvas shape.
- **Right:** **one** main button for the moment: Pick a seat → Start the game → Start the timer → Pass the canvas → See the finished pieces. Then Menu.
  - Secondary buttons appear beside it only when they help: Pass everyone on, or Pass while the clock waits.
  - The host's Pause/Resume sits quietly next to the timer.
- **The room has the same bar,** and the Menu now works in the room too. Before, the room had no Menu at all.
- **What's in your hand** (tool, color, a × to put it down, plus the hint text) moved to the canvas toolbar, beside Rotate and zoom. Tap the tool name for its settings.

### Reach your people (dock)
- **Labeled buttons:** Mute, Video, People, Notes (with an unread badge), Radio ("on" badge) | Leave.
- **Video only changes your camera,** never your mic. Others see your avatar while it's off. It replaces "Switch to camera / avatar".
- **Room, Save data and devices moved out of the dock:** Room is the top-bar switch; Save data and devices are in the Menu.
- **Panels now open in the room too:** Notes, Radio, Invite and Setup.

### Find occasional things (Menu)
- **Party:**
  1. This party: Party setup, Timing, Invite people, Open the gallery, Hand off hosting.
  2. View: People strip (top / small window / own window / hidden), saved table layouts, scroll-wheel zoom.
  3. Devices: **Video and room on my phone…** (opens straight to the QR code), **Paint on a tablet…**, All my devices…, Save data.
  4. Help: Keyboard shortcuts (a new list), Send feedback, Download painting data (for bug reports).
  5. Account.
  6. Leave or end the party…
- **Practice:**
  - This piece: Download as a picture, Start a new canvas…
  - Then View, Help and Account.
  - The **title is now the masking-tape label** in the top bar: click it to rename.
  - Save stays in the top bar only.
- **Removed duplicates:** the View dropdown (now in the Menu), Save in the Menu, the invite link inside Party setup (now a button that opens Invite), Tool settings and Put tool down (now on the readout).

### See the room
- **Wider room view:** it opens at the widest zoom (up to 100° tall on big screens), level with the horizon, from the middle of the room. **Your seat / Middle of the room** is a small, quiet switch.
- **Shorter Places list:** one row per place (name, who's there, a **Sit** or **Move** button). It was 48 rows, now 24.

### See everyone while painting (room strip)
- **What it is:** `room/RoomStrip.svelte`, the room's own panorama as a CSS band.
  - Everyone sits at their chosen seat's angle, and your seat is in the middle.
  - Each person's tag says "painting" or "passed".
  - Tap someone to open the room facing them.
- **Where it goes:** along the top, in a small movable window, or in its **own always-on-top window** (Chrome and Edge, `room/popout.ts`). It replaces "Around the table".

### Small screens
- **One-row top bar:** where you are, the main button and Menu, with the timer on a second row. The party name tape hides.
- **Party panels are bottom sheets** with **Tuck away**. A tucked panel becomes a tab on the right edge that brings it back, and keyboard focus follows it.
- **Party setup** opens by itself only on roomy screens. On a phone it's in the Menu.

## Files

- **New:**
  - `party/LeaveDialog.svelte`
  - `party/PartyExit.svelte`
  - `room/RoomStrip.svelte`
  - `room/popout.ts`
- **Changed:**
  - `Studio.svelte`, `PaintingTable.svelte`, `PartyCanvas.svelte`, `CallDock.svelte` and `StudioPanel.svelte`
  - `RoomView.svelte`, `PracticeTable.svelte` and `JoinForm.svelte`
  - `DevicesDialog.svelte`, `DevicesPanel.svelte` and `PartyRadio.svelte`
  - `connection.svelte.ts`, `App.svelte`, `protocol.ts`, `party.ts` and `party.test.ts`
- **Docs:** `DECISIONS.md` has six new entries dated 2026-11-23.
- **Scratch:** helper scripts in `tmp/claude-ux/`, which is gitignored and safe to delete.

## Please try in the morning

1. **Pop-out strip:** in Chrome, Menu → View → "In its own window". The test browser blocks pop-ups, so I couldn't open the real window. I only confirmed the browser supports it.
2. **Video button with real cameras** (LiveKit): turn video off and on, and check the mic stays as it was.
3. **"Video and room on my phone…"** with a real phone: scan the code, and the phone should be the party half (room plus call).
4. **The strip at the painting table:** chairs close together can overlap a little. Tell me if it needs spreading out.

## Not done yet (next rounds)

- Leaving on one device only removes that device; your other linked devices stay (existing server behavior). The dialog says so.
- Raise hand and reactions.
- Undo/redo, eyedropper and recent colors (from ACTIONS-AND-MENUS.md).
- A signed-in review of the account area.
- On a phone, the painting table's own tool panels still flow below the canvas. They're the next thing to turn into tuckable sheets.
