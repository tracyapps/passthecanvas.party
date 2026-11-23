# UX audit: menus, party controls and the room

Nov 23, 2026. Seen live on passthecanvas.party at 1440×900 and 375×812: the
practice table, and a test party as host (lobby, room, painting, menu). The
account area was read in code only, not seen signed in.

## The problem in one line

Controls are grouped by **where they were added**, not by **what the artist is
doing right now**. Each of the three surfaces (top bar, Menu, bottom dock) holds
a mix of game, call, view and account controls, so people hunt, and the same
job shows up in two or three places.

## Who it's for, and the one thing each must do

| Person | Where | The one thing |
| --- | --- | --- |
| Solo painter | Practice table | Paint, then keep it |
| Guest | Party | Paint my turn and see my friends |
| Host | Party | Get everyone seated, then keep the game moving |

## The party journey, stage by stage

| Stage | Question in the artist's head | What should answer it |
| --- | --- | --- |
| 1. Arrive | "Who am I here?" | Join form (works well) |
| 2. Lobby, in the room | "Where do I sit? Who's here? When do we start?" | Wide view of the room, seats, host's **Start the game** |
| 3. Painting | "Whose canvas, how long left, what do I do when it rings?" | Round + timer + **Pass the canvas**; friends visible |
| 4. Watching / waiting | "Who are we waiting on?" | Who's still painting, at a glance |
| 5. Reveal | "What did we make?" | Finished pieces, download, keep the gallery |
| 6. Leave | "Did I mean to leave?" | Confirm, then a kind goodbye |

Today stages 2–4 fall apart: the room and the canvas are two separate worlds
joined by an unlabeled globe icon, and the friends you're partying with vanish
the moment you're at the canvas (unless you dig "Show guests" out of the Menu).

## Findings, ranked

### Must fix (blocks the main task)

1. **Phone party layout is unusable.** At 375px the top bar fills about half the
   screen (party name, timer, 6 buttons, Menu), the "Around the table" panel sits
   on top of **Pass the canvas**, and the dock covers the bottom of the canvas.
   *Fix:* the three-shelf layout below; on phones the top bar is one row (timer +
   primary action + Menu) and everything else moves into the dock or Menu.
2. **The dock's icons don't say what they do.** Globe (= room), signal bars
   (= save data) and the devices icon only explain themselves to screen readers.
   Globe means "web" or "language" to most people, which is why it got clicked
   by accident. *Fix:* visible labels under every dock icon, and replace the
   globe with a labeled **Room | Canvas** switch (see shelf 1).
3. **Leaving has no confirmation** and "Leave the party" sits in the middle of
   the Menu, between "Pick a seat" and "Table". *Fix:* last item, alone, red,
   asks first ("Leave the party? Your canvas keeps going with the others.").
4. **Two primary buttons at once.** In a game the host sees cream pills for
   both **Pass the canvas** and **Start the timer**; on a 1440px screen the bar
   also wraps to two rows. *Fix:* one primary at a time, chosen by the moment
   (see the table under shelf 1).

### Should fix (confusing, duplicated or inconsistent)

5. **Duplicates.** Save appears 3 times on the practice table (status pill,
   Save button, Menu). Camera appears twice in a party with different meanings
   ("Switch to camera" text button vs. the dock's camera icon). The invite link
   is in both Party setup and Invite people. Saved views are in both the View
   dropdown and the Menu. *Fix:* one home each (map below).
6. **Practice Menu is mostly not about the piece.** Of 10 items, only 3 belong
   there (Download PNG, New canvas, account). Title is a text field inside a
   menu; Tool settings and Put tool down are greyed out until you hold a tool;
   "Scroll wheel zooms canvas" and "Export painting data" are settings.
7. **Party Menu group has no heading**, and says "Pick a seat in the room"
   even after you're seated (the label follows the game phase, not your seat).
8. **Room viewpoint buttons look like the main action.** "From your seat"
   (pressed) is styled exactly like **Start the game**. *Fix:* a small segmented
   switch, visually quieter than the primary.
9. **The room's "Jump to" list doubles itself.** Each place is one row and its
   "Sit here" is a second row: 24 places become 48 rows. *Fix:* one row per
   place, name on the left, Sit here button on the right; group by zone
   (Painting table, Couch, Floor…).
10. **Room view is too zoomed in.** No default zoom is set, so the viewer uses
    its middle setting (about 60° tall). From your seat you see two chairs and a
    window. *Fix:* start at the widest setting and allow wider on big screens
    (see "Wide angle" below); in the lobby, start from the middle of the room.
11. **Top bar mixes painting readouts with party controls.** "Tool selected /
    Current color" sit beside the party name, timer, Radio and Notes. *Fix:*
    move the tool + color readout to the canvas toolbar row (beside Rotate and
    zoom), where your eyes already are when you paint.

### Nice to have

12. Hint text in the top bar truncates mid-sentence ("Drag the…").
13. Practice title could be the masking-tape label itself: click to rename.
14. Account area (code read only): dashboard's three entry buttons are clear;
    worth a signed-in pass later.

## The fix: three shelves, one job each

The rule that makes every future control easy to place:

- **Top bar = the game.** Where am I, what's happening, what's my next step.
- **Bottom dock = you and your people.** Mic, camera, friends, chat, music, leave.
- **Menu = occasional.** Things you do once a party or less.

### Shelf 1: Top bar (left → right)

| Left | Middle | Right |
| --- | --- | --- |
| Party name tape · **Room \| Canvas** switch | Round 2 of 6 · timer · "Maya's canvas" | One primary action · Menu |

The one primary action, by moment:

| Moment | Host sees | Guest sees |
| --- | --- | --- |
| Lobby, not seated | Sit somewhere (scrolls to seats) | Sit somewhere |
| Lobby, seated | **Start the game** | "Waiting for the host" note |
| Game started, clock not running | **Start the timer** | note: "You can paint now" |
| Your turn | **Pass the canvas** | **Pass the canvas** |
| Waiting on others | "Waiting for 2 artists" (+ host: Pass everyone on) | "Waiting for 2 artists" |
| Reveal | **See the finished pieces** | same |

Pause/resume the timer and Timing move into the Menu's "This party" group for
the host (still one tap via the timer itself: tapping the dial opens Timing).

### Shelf 2: Bottom dock (labeled icons)

`Mic · Camera · People · Notes · Radio | Leave`

- Camera off = your avatar shows. That replaces "Switch to camera / avatar".
- **People** toggles the room strip (below), which replaces "Show guests".
- Notes and Radio move here from the top bar, with their unread/playing badges.
- Save data and Your devices move to the Menu.
- Matches DESIGN.md's dock: "mic, camera, chat, react, room, more, leave".

### Shelf 3: Menu (same order everywhere, every group has a heading)

**Party**
1. *This party* (host): Party setup / Timing, Pause the timer, Invite people,
   Pass everyone on, Open the gallery. Guests: Invite people, Open the gallery.
2. *View*: Room strip (off / top / picture-in-picture), Saved views…, Scroll
   wheel zooms canvas.
3. *Devices*: Use another device, Save data (hide video, keep voices),
   Camera & mic check.
4. *Help*: Keyboard shortcuts, Send feedback.
5. *Account*: Signed in as… · My studio · Sign out.
6. **Leave the party** (red, confirms).

**Practice table**
1. *This piece*: Download PNG, New canvas…, Download painting data (.json).
2. *View*: Saved views…, Scroll wheel zooms canvas.
3. *Help*, *Account* as above (+ My practice pieces).

Removed from the Menu: Title (becomes the tape label), Save (the status pill
already saves), Tool settings and Put tool down (live on the tool readout: tap
the tool name for settings, × or Escape to put down).

## New: the room strip and picture-in-picture

**What:** a narrow panoramic strip across the top of the canvas view showing
the whole room from the middle, with each person's video or avatar sitting in
the spot they chose. It replaces the "Around the table" panel and makes the
Room button something you need less often.

**Why it's cheap and fits the stack:** the room panorama is already a flat
360° image (4096×2048), and every seat has a yaw and pitch in `spots.json`.
A strip is just a horizontal band of that image as a CSS background, with
people placed at `left: (yaw + 180) / 360 × 100%`. No three.js, no second
viewer. `background-repeat: repeat-x` lets it wrap around so your own seat
can sit in the middle.

**Sizing:** at 4 px per degree, a strip about 140px tall shows the full 360°
in 1440px (pitch roughly +15° to −20°, which holds every seat but the floor
snacks; nudge the band if that one matters). Narrower screens show a half-room
window centered on you and scroll sideways.

**What it shows:** name, video/avatar, and a small state on each person
("painting", "passed", "your turn next"), which answers stage 4's "who are we
waiting on?" for the host.

**Accessibility:** it's a list of people (`<ul>`), each a button ("Look at
Maya on the couch") that opens the full room aimed at them. Names are text,
not only pictures. Turning it off is one tap (People in the dock).

**Picture-in-picture options**, from simplest:
1. *Corner window:* the same strip, or a small square crop around your table,
   in a movable corner window (reuses the StudioPanel drag).
2. *Pop-out window:* Chrome and Edge's Document Picture-in-Picture puts the
   strip in its own always-on-top window, for people who want the canvas full
   screen. Feature-detect; hide the option elsewhere.
3. *Another device:* already planned (phone shows the room).

## Wide angle by default

- Set the room viewer's default zoom to its widest (`defaultZoomLvl: 0`) and
  raise the widest field of view on big screens (around 100° tall instead of
  90°), keeping the current narrower limit on phones where wide angle
  distorts badly.
- In the lobby, start **from the middle of the room** so you can see who's
  where before picking a seat; after you sit, offer "From your seat".

## Suggested iteration order (before the first tests)

| Round | What | Size |
| --- | --- | --- |
| 1 | Three shelves: top bar with one primary, labeled dock, regrouped Menu, leave confirmation, Room \| Canvas switch | Mostly markup + SCSS |
| 1 | Wide default room view | A few lines |
| 2 | Room strip (top) with seat states | New component, CSS-positioned |
| 2 | Jump-to list merged rows, quieter viewpoint switch | Small |
| 3 | Phone layout pass, picture-in-picture options | Medium |

## What to watch for in the first tests

Ask testers to do these without help, and note where they look first:

1. Mute yourself, then turn your camera off.
2. Go see who's sitting on the couch, then come back to your canvas.
3. Pass your canvas when the timer rings.
4. (Host) Start the game, then pause the timer.
5. Leave the party.
