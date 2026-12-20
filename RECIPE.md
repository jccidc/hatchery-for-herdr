# Hatchery

Organize agent work across spaces, tabs and a collapsible timeline. Keep local resource usage and optional Spotify controls in view. Dock Lantern Vale when you want a living map of the work.

![Hatchery](preview.png)

## What you see

- **Left** — Start at 322 px wide. Stack search and window controls (46 px), resizable Spaces (112 px), Agents filling the middle, appearance controls (40 px), CPU, RAM and commit meters (91 px) and the native footer (32 px). Choose Chips, List, Tree or Groups for Spaces. Detailed agent rows use two lines at 44 px. Offer Minimal, Compact and custom fields. Keep Colors, Layout, Rows, Town and Tabs together above the meters.
- **Center** — Put tabs in a 36 px strip. Dock Lantern Vale at about a quarter of the window height above the active terminal. Keep the native 340 px Files or Changes panel beside the terminal when opened. Across the bottom, give workspace status and optional Spotify controls a 28 px strip, reserving 310 px for music.
- **Right** — Open Thoughts from Workspace under Agents & spaces. Give it 356 px alongside both town and terminal. Put collapsible chat and project file shortcuts below the thought feed. Keep these separate from the native file browser.
- **Palette** — Use Vale Dusk in dark mode with chrome #191823, panels #211f2d, text #f6f0e8, accent #7cdcea and cursor #ffda8b. Offer Vale Midnight as an alternative. Use Vale Morning in light mode with parchment #fffaf0 and teal #15675f. Use the host UI font for controls. Give Village Post 25 px Georgia headings, 14 px body text, wine #812b40, gold #ffd487 and paper #ffefca.

## How it behaves

On first launch show the Hatchery logo, a town preview, the Workspace presets and an optional five-step tour. Living Workspace starts with a docked Cinematic town with Always motion. Offer Pixel alongside Cinematic and Smart motion that pauses after 25 seconds of inactivity. Balanced hides it and pauses sound and care. Focus also disables automatic shows and reduces motion. Keep per-preset overrides. Local pet lines use status and titles. Require separate opt-in for AI thoughts. The first real task hatches an egg. Busy pets carry work props, blocked pets show an exclamation mark, finished pets celebrate and idle pets stroll or take a break in town. Click a pet for its card or its title to focus the agent. Click a status count to filter or clear. Right-click for chat actions. Click a group heading to fold it.

Show a short-lived draggable pet window above the terminal for focused status changes. Route thoughts to Sidebar, Terminal, Both or Off. Use a nonpersistent Herdr window and leave the prompt and history intact. Focus defaults to Sidebar.

Visit Town for a draggable view. Dock reserves terminal space. Float returns to a small draggable view. Click a resident for its card or active chat. The purple house opens the Hatchery, the egg hall opens Collection and the teal house opens Journal. Click the light control to preview the opposite time of day. Esc or an outside press dismisses Collection.

Highlight dividers on hover. Drag to resize. Route Dock, Float and Hide through one town setting so only one view runs. In Thoughts, group by time, space or resident. Needs you follows live blocked agents even with history off. Keep history opt-in and limit it to the last 24 hours or 1,000 entries, whichever is smaller. Let the center divider collapse and restore Files.

### Project tabs

Group by stable tab ID within each space. Give an expanded project a continuous tinted outline around its name and its sessions. Keep the header name-only, with counts and activity on hover. Start in Stacks with one group open at a time. Adaptive allows several open groups. Focus favors pinned, active and blocked sessions. Keep All searchable even when labels shrink. Support dragging tabs and entire groups, and offer same-folder suggestions without assigning them automatically.

For an explicit cross-space move, accept only one terminal in a local tab with another tab remaining in the source. Verify terminal identity and source labels, park the pane, then relabel the live terminal with the destination space and unchanged tab ID. Restore the name and assign the project only after adoption. Recover to the source on failure. Keep native window buttons and Files and Changes accessible.

### Jobs and homes

Bring the town to life with five work sites. Use status transitions and title hints only. Assign gardening, field work, watering, orchard harvest or repairs. At 9 and 18 seconds of active work change the illustration. Pause while blocked. Reserve the last illustration for completion. Press a resident or plot to see the larger action with stats. Preview controls never mutate progress.

After a finish, watch the celebration and the walk home. Idle and disconnected companions occupy the existing village huts. Use six cottages per Cinematic lane and up to twelve places in Pixel. Fill visible homes before sharing rooms. Never house residents in the named halls or on backdrop roofs. Use the same world coordinates for movement, close-ups and the locator. Click a pet above a roof with drifting Zs to peek inside. A working agent heads back outside. Blocked agents stay at their plots. Cottage activities leave agent sessions and progress unchanged. Use **Hatchery | Visit a resident at home** to find a resting companion.

### Inside the village

Click a building or its sign. The Incubator has scrollable shelves. Pick a chat egg to inspect it or the town egg to spend warmth. A bouncing egg marks a ready nest. Chat eggs and town eggs share a centered reveal. Click outside or press Esc to dismiss it, skip to the newborn, or choose Meet to view its card. Automatic reveals close after eight seconds. Try **Hatchery | Incubator hatch preview** without spending warmth. In Collection, select a portrait to see its card or elder. Open full collection shows the family grid. The Journal has chapters for village progress, milestones and notices. Choose an entry to visit its resident. The latest hunger or thirst notice offers Feed or Water while the pet still needs it. The first two feeds are free, then feeding costs two treats. Water is free.

Look for an activity icon above a cottage or drifting Zs for a nap. Click a resident for a closer look. Pets cook, watch fish or TV, walk, read and sleep. Use **Preview next activity** and **Live** inside a cottage. Idle pets can visit the gardens, orchard or riverbank, or share a story with a neighbor. Work and requests for input take priority.

With Pet care enabled, an outing can turn up a treat for that pet or refill its water. Check Milestones in the Journal. The town can find up to two items per local day, at least 30 minutes apart. There is no offline catch-up. Outings do not change task counts, warmth or XP.

Preview all 50 families from Egg to Elder in Collection, matching the chosen town style. Reserve 25 for breeding. Show the two required families and their growth in the breeding book. Both parents must be adults or older. Legendary recipes also need at least one elder. Keep one active pairing and leave both parents in the village. Count only new finishes toward its separate eight-warmth daily allowance. Common through Legendary eggs need 8, 16, 24, 32 and 48 warmth respectively.

Let residents earn Sparks for the shop. Keep outfits cosmetic. In December, light the tree as ornaments arrive. The tree and Post share one daily parcel. In Cinematic, unlock Cider Ridge, Tidebell Bay and Starfall Peak at 7, 13 and 19 families.

### Village Post

Put a red mailbox below the eastern cottages. Also offer **Hatchery | Village Post** in the command palette. Fly in a small owl for mail and updates. Skip the flight with reduced motion. Let the user edit and copy a bug or idea, then choose whether to open GitHub and post it there. Never send automatically. Offer manual reply refresh and optional 30-minute checks. With updates enabled, check daily and ask before installing on exit.

## Built from

Create `layouts/hatchery.json`, a row with no native title bar, 14 by 12 px terminal padding and a 1 px divider. Place the layout alongside `mods/hatchery/` and `themes/`. Use the following tree. Names in parentheses are `props.part` values unless specified.

- `sidebar` column — shipped `sheet-side` (top), a column of Hatchery (spaces, agents) with a 2 px divider, Hatchery (look, meter), then `sheet-side` (foot).
- `work` column — Hatchery (tabs), a `workspace-dock` row, then a row of shipped `workspace-status` and Hatchery (music).
- `workspace-dock` — a `vale-stack` column followed by Hatchery (thoughts). Start both thoughts and vale hidden until preferences load.
- `vale-stack` — Hatchery (vale) with a 260 px fallback and a 3 px divider, then `work-body` containing `sheet`. Place the active tab in `sheet` with a 32 px `sheet-pane` header and 1 px focus ring. Beside it, hide a stack of shipped `files` and `changes` with `bare` true until requested.

Use one Hatchery entry point. Dispatch block renders by `part` and overlays by `menu`. The agents block observes `agents()` and writes progress. Key saves by address, deduplicate finishes by segment timestamp and keep the last 60 milestones. Use `layout.show`, `layout.hide`, `layout.resize`, `openOverlay` and `agent.focus`. Register the hatch, home visit and owl previews in the command palette. Use native loops and transitions for sprites, separate seasonal day and night panoramas, stage portraits and locally synthesized sound files.

Use Windows media controls, macOS Automation or Linux MPRIS for opt-in Spotify. Disclose artwork requests first. AI thoughts use Node, hc and the chosen signed-in provider CLI. Connected builds use GitHub CLI for reports and Node.js 20+ with GitHub CLI for updates. Keep local reactions independent of these programs.

## Watch out

Clamp the dock to 180 to 540 px and Thoughts to 304 to 620 px. Render only the active street. Finish constructing every row before adding it to a parent. Herdr elements are single-use. Respect reduced motion, mute and quiet hours. Keep existing saves and explicit choices on upgrade. Exclude personal data, event logs and startup helpers. Use fictional projects in previews. Never type into real terminals to test a hatch. Windows has the native installer. Linux and macOS use the Python preview installer.

## Done when

- Collapse a project, find a hidden member, drag the group and move a single local test terminal to a second space. Verify the tab ID, name, running process and file links survive.

- Herdr checks the mod, the layout loads, each building opens the correct page and the terminal remains available below the dock.
- New chat eggs roll Common families. A completed task gives one warmth, two for 15 active minutes, up to eight per local day. Eight warmth hatches a town egg. Give each founding family a draw weight of 10, 7, 4, 2 or 1 from Common through Legendary. Two town repeats guarantee a missing family on the next draw if one remains. A catch-up boost can fill the town nest on a later active day. It never fills the breeding nest.
- Preview an undiscovered family and play the eight-second hatch demo. Neither changes discovery, XP or warmth. Confirm a breeding pair survives reopening the book.
- Switch Dock to Float to Hide to Dock. Only one town appears. Open Spaces in Workspace, restore Files with the divider and focus a blocked chat from Needs you.
- Preview an owl delivery and open its letter. Confirm closing a report draft sends nothing. Verify outside dismissal, mute, profile persistence, backup and restore.
