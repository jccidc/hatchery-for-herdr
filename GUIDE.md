![Hatchery](hatchery.svg)

# Hatchery for Herdr

See which agent needs a decision, open the right file and jump back to the chat. Watch Lantern Vale grow as your agents work.

## Quick start

**Windows** · Open Herdr once and make sure `herdr-app.exe` is on PATH. Extract the ZIP into a new folder, double-click **Install.cmd**, press **Y**, then select **Hatchery** in Herdr's layout picker. For a managed installation, close Herdr and use **Update.cmd** instead. Back up custom code first.

**Linux and macOS preview** · With Python 3.9+ and `herdr-app` on PATH, open Herdr once, quit it and run `python3 install.py check` followed by `python3 install.py install` in the extracted folder. [Platform notes](#macos-and-linux-preview)

**First launch** · Living Workspace docks Cinematic town above your terminal. The default dark palette is Vale Dusk. Light mode uses Vale Morning. Choose Balanced or Focus for a quieter start. Local reactions use agent titles and status. [AI thoughts](#pet-thoughts) require separate permission to send terminal excerpts to a provider.

![Example workspace with fictional projects and music](preview.png)

## Project tabs

Right-click a tab and choose **New project**. Name it and choose a color and an icon. The name appears on the bar. The icon appears in the project menu. Hover over a project to see its sessions and activity.

- **Group** by dropping a tab on the center of a project name. Click the name to collapse or expand the group. Right-click the name to edit it, start a session or ungroup without closing any tabs.
- **Reorder** by dragging a project header or a tab to an edge. Drop a tab on another project's member to join. Drop it on a loose tab to remove it from the project.
- **Find a session** under **All**. Search by title, project or folder. The list covers the current space, including hidden tabs.
- **Move a running tab** with **Move to space…**. Pick a local space, then an existing project, **New project…** or **Move without a project**. Hatchery follows the moved session. The tab must contain one local terminal and at least one other tab must remain in its source space. Split tabs, remote sessions and mod panes stay put.

Open **Tabs** beside **Town**. **Stacks** opens one project at a time. **Adaptive** lets several stay open. **Focus** prioritizes the active tab, pins and requests for attention. Each space remembers its own style and groups. Folder matches are suggestions. A tab project groups sessions independently of the folder links in Files.

Groups use local space and tab IDs in Herdr shared settings. A cross-space move verifies the terminal with `hc get`, parks its pane, then uses `hc label` to reattach the running terminal with the original tab ID. This preserves chat file links. The new pane can have different scroll and zoom state. If attachment fails, Hatchery tries to return the terminal to the source. Use the recovery notification if the terminal remains parked. Tested on Windows with Herdr 0.1.21 and herdr-core 0.1.23.

## Work across projects

- Choose **Chips**, **List**, **Tree** or **Groups** beside Spaces. Chips keeps projects compact. List shows branches. Tree opens a project's tabs without making you hunt through every tab bar. Click a chevron to expand, a tab to visit it, or right-click a space to rename it. Groups adds colored headers, project markers and status. Use the dots on a header to change its color.
- Open **Rows** beside Colors and Layout. Pick Minimal, Compact or Detailed. Change the line count, sizes, spacing or individual fields while watching your sidebar. The row grows to fit its contents. Hiding a pet here leaves its progression running. **Save custom** remembers one combination, **Load custom** restores it and **Reset** returns to Detailed.
- Click **Need you**, **Busy** or **Done** to filter. Click again to clear. The command palette includes **Next agent needing input**.
- Right-click an agent to rename the chat, pin it or assign a color. Use the layers button to group by timeline, status, space or program and sort by name or recent activity. Fold sections by clicking their headings.
- **Workspace** controls Spaces, agent organization, system meters, music and companions. **Colors** changes palettes and system, light or dark mode. **Layout** switches Herdr layouts. The footer gear stays with Herdr.
- Turn off **Pet companions** to hide pet artwork, pause progression and stop automatic pet shows and thoughts. Re-enable thoughts separately. Your collection stays saved.

## System and music

The sidebar reads local CPU and physical memory every ten seconds while visible. Commit is shown on Windows and Linux where available. Windows tries typeperf first. If Windows can't resolve the English counter names or returns incomplete data, Hatchery asks Windows for the same readings through local CIM queries. The meter shows an unavailable state if a reading fails. Native checks exercise both meters on macOS and Linux.

Open the Spotify strip at bottom right and choose **Connect Spotify**. Start a song in the desktop app to see the artist, track and artwork. Switch tracks, pause, adjust player volume where available or pin a playlist by pasting its Spotify link. **Disconnect** stops polling. Closing the strip also lets the helper expire. Hatchery needs no Spotify password or API key.

Windows uses system media controls and their artwork. macOS and Linux use local playback controls and can fetch album artwork from `i.scdn.co` while connected. See [platform notes](#macos-and-linux-preview) for setup.

Use the command palette for player controls. The optional shortcuts.example.json shows layout-only bindings. Merge only the entries you want into the corresponding section of Herdr's keys.json. The installer leaves existing shortcuts alone.

## Windows setup

Extract the entire archive first. Open PowerShell in the extracted folder. To check package integrity and compatibility without installing anything, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Hatchery.ps1 -Action Check`. Verify the ZIP digest against the one supplied separately. File checks detect damaged extracts and do not authenticate the publisher.


1. Open Herdr once. You need herdr-app.exe on PATH.
2. Extract the entire ZIP. Open PowerShell in the folder containing this file.
3. Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Install-Hatchery.ps1`. This applies to this process only.
4. Choose **Hatchery** in Herdr's layout picker. If the layout is missing, reopen Herdr when convenient.

This preview adds a separate layout and three palettes, Vale Morning, Vale Dusk and Vale Midnight. Existing installations with conflicting names are left untouched. Sleep and startup automation are excluded.

## First visit

**Living Workspace** starts with Cinematic town docked above the terminal at about a quarter of the window height, plus sound, motion, care, hatch pop-ups and local thoughts. Drag the divider to resize. Animation starts on **Always**. Under **Workspace > Sound & motion**, select **Smart** to pause motion after 25 seconds of inactivity. Choose Pixel on the welcome screen or switch styles later under **Town**. Click any silhouette in Collection to see its stages. Only breeding families have recipes. **Balanced** keeps motion and pop-ups, silences sound, hides the dock and pauses care. **Focus** keeps pets, XP and quiet local thoughts, with the dock, sounds, care and automatic shows off and motion reduced. Choose a preset, change any switches and select **Start working**. Each preset remembers its changes. Reopen it from **Workspace → Display & layout → Workspace presets**. Those switches never authorize an external provider.

Click the **✦ species count** beside Workspace in the Agents header, then **Watch demo** at the top of Collection. The same button appears inside the town’s Collection hall. You can also press **Ctrl+P** and search for **Hatchery | Hatch demo**. The preview leaves progress unchanged. In the Agents header choose Town. Drag the sky to move it, choose Dock to watch above the terminal, drag the divider to resize, or choose Float. Click the purple hut for the Hatchery, the hall for Collection and the teal hut for Journal. Choose a resident to inspect it or jump back to its active chat. The strip at the bottom of town clears after 30 seconds. Selecting a resident again restarts the timer. The larger close-up stays open until you dismiss it. Open **Workspace → Sound & motion** for **Reduce motion**. With it off, choose **Smart** to pause dock and sidebar animations after 25 seconds or **Always** to keep them running. Hovering or a change in chat status wakes Smart motion.

New chat eggs draw from eight Common families. The first three chat hatches in a new collection differ. Later ones can repeat. Existing eggs retain their original rolls.

The shared nest earns one warmth per finish, two after 15 active minutes, up to eight per local day across all chats. A catch-up boost on the first finish of a new active day counts toward that limit. XP and treats continue after the limit. Warmth carries over. Hatching costs eight and leaves other pets in place.

Town eggs draw from the 25 founding families, with common species more likely. After two consecutive town repeats, the next town egg guarantees a missing founding family while any remain. A new town discovery resets the count. Chat hatches do not spend that guarantee. One in 32 genes carries a Prism sparkle. Collection, Journal and Town use the same save.

### Village Post

Click the **red mailbox** below the eastern cottages, or press **Ctrl+P** and choose **Hatchery | Village Post**. Check the Inbox for letters and invitations, read **Patch notes** or collect a seasonal stamp in **Deliveries**. The Christmas parcel is the same daily gift you can open at the tree.

**Report a bug** and **Suggest a feature** let you review and copy a draft. Version, platform, town style and motion settings are optional. Closing the window discards your draft. Offline builds only offer copying.

In connected builds, **Continue to GitHub** copies the details and opens an issue with the title filled in. Public issues are visible to everyone. Remove sensitive details from the text and screenshots before posting. Paste the details, add any screenshots and submit on GitHub. Keep the title prefix so **My reports** can find it. With GitHub CLI signed in, refresh manually or opt into 30-minute checks. Herdr stores titles and short reply previews locally in shared storage. **Clear** removes the cache and stops automatic checks. The owl alerts you to replies and status changes. A completed bug with a maintainer response earns 25 Sparks once.

Press **Ctrl+P** and choose **Hatchery | Preview owl delivery** to try the messenger. Click the owl to read its sample letter. This preview never downloads an update. The owl appears in the docked town or in the sidebar when the dock is hidden. Reduced motion skips the flight.

### Breeding book

Select any silhouette in **Collection** to preview the baby. Click any stage from Egg through Elder without leaving the grid. For breeding families, choose **View breeding recipe** to open that family in the Hatchery, or browse all five rarity tabs in **Hatchery → Breeding**. Previews leave discovery progress unchanged.

There are 25 recipes, each yielding one exclusive family. Raise both parents to Adult or Elder. Legendary recipes need at least one Elder. The book picks the most mature resident from each family. Retired pets keep their records and cannot start a new pairing. Both parents stay in town and keep their XP.

Choose **Pair** to start one egg. New finishes across all chats warm it alongside the regular town nest. Each finish earns one warmth, or two for 15 active minutes. The breeding nest has its own daily limit of eight. Saved warmth and catch-up boosts belong to the town nest. Closing the book keeps the pairing and its progress.

| Rarity | Recipes | Warmth | Minimum active days |
| --- | ---: | ---: | ---: |
| Common | 5 | 8 | 1 |
| Uncommon | 7 | 16 | 2 |
| Rare | 6 | 24 | 3 |
| Epic | 5 | 32 | 4 |
| Legendary | 2 | 48 | 6 |

For example, pair **Cobbit + Driftfin** to hatch **Buzzelgum**. Once the egg is ready, click the bouncing egg above the Hatchery, then **Hatch**. The newborn joins Collection. Use **Swap pet** on a chat to raise it through work. Each recipe can be completed once.

## Maintenance and privacy

Use the installer command above with -Action Backup to snapshot progress. Backups go under the Herdr home in backups/vale-<time>/state-v1.json. Keep backups private. Exit Herdr before using -Action Update, -Action Uninstall or -Action Restore -SaveFile "path to your trusted backup". Update and Uninstall only manage installations made by this package. Both preserve collection data. Restore replaces progress, backs up the previous save and disables thoughts and the music connection. Keep an independent copy before switching PCs.

Local data/hatchery contains the save, daily status logs including task titles, agent addresses and project names, and optional thought status logs. Event logs remain until removed. Backups can contain these identifiers. Playlist names and identifiers are saved in preferences. Local track details and up to four cached artwork files can remain in data/hatchery/music after disconnecting. Do not share personal data, saves or logs.

## macOS and Linux preview

With Python 3.9 or later and herdr-app on PATH, close Herdr and use `python3 install.py check` followed by `python3 install.py install`. Replace install with backup, update or uninstall for maintenance. To recover an older collection, close Herdr and use `python3 install.py restore --save-file /path/to/your/state-v1.json`. Restore backs up the current save and resets both optional connections. The default location is ~/.config/herdr-app. Set HERDR_APP_HOME if you chose another location. Check validates the package and runs the Herdr mod checker. Restore accepts both the original 25-family saves and current 50-family saves.

- **macOS** uses `afplay` for sound. For Spotify, launch the desktop app and allow control when macOS prompts. Review access under System Settings > Privacy & Security > Automation. Herdr needs to find `python3`.
- **Linux** uses `xdg-open` for links, `paplay` or `aplay` for sound and the desktop session bus for Spotify. The player needs MPRIS and the `dbus` module in `/usr/bin/python3` (`python3-dbus` on Ubuntu). AI thoughts check idle time with `gdbus` on supported desktops or `xprintidle` on X11. If the desktop cannot report activity, AI requests pause. Local thoughts still work.
- **Test coverage** includes native Herdr on Apple silicon and Ubuntu x64 with a virtual X display. Automated tests use simulated Spotify and provider replies. Account permissions, physical audio output and other desktop environments remain unverified.

## Chat and project files

Choose **Workspace → Agents & spaces → Thoughts & files → Show panel**. Files work with history and AI replies off. Use **+ Add** to link a file or folder to **Chat** for this terminal or **Project** for chats using the same folder. Click the project name to choose its folder. Collapse either group with its arrow, or click **Files** to collapse both.

For the charcoal, gold and cyan palette, select **Workspace → Display & layout → Colors → Vale Dusk**.

Click a name to open a folder, common document or media file. Other file types open their containing folder. The chain icon copies the full path. **••• → Remove link** keeps the original file. Saving over a file keeps its link current. If you move it, link the new path. A replacement terminal can have a new chat identity.

Links and project choices stay in `data/hatchery/links/index.json` under the local Herdr app folder. Other local processes with file access can read the paths. The panel watches that folder only. It never reads terminal text or indexes project contents.

## Pet thoughts

Choose **Workspace → AI thoughts → Show panel** to open a right panel from the tab bar to the status bar. Lantern Vale and the terminal resize together. Drag the divider to adjust the panel width or click × to close it. **Needs you** shows agents currently waiting for input, even with history off. Click a live entry to return to its chat. The pet's strongest trait gives it a consistent voice through swaps and evolution. Detective, Laid-back, Chaos, Kind and Smartass each have their own take on the same request.

**History off → Start history** enables local history for future status reactions and optional AI replies. It makes no extra provider requests. **Time** lists the newest messages first. **Spaces** groups them by workspace and **Residents** groups them by pet. Closed or reassigned chats can be unavailable. History uses Herdr's shared storage, so other installed mods can read saved messages, pet details, chat titles, identifiers and space names. Hatchery keeps the newest 1,000 entries within 24 hours, subject to a 900 KiB cap. It prunes on launch and while running. **Clear now** erases the list. **Turn off and clear** also stops recording.

Try **Hatchery | Hatch demo** for the illustrated egg, hatch and first evolution. Animated hatches play two knocks and a shell crack before the reveal chime. Reduced motion skips the animation and shell sounds. Real hatches and evolutions use the same dismissible dialog.

Local thoughts are on by default. They use built-in lines, pet details, the chat title and agent status. They do not read terminal text or use an account. AI pet thoughts start off on new installs. In **Workspace**, choose **Claude Haiku** or **Codex**, then turn **AI pet thoughts** on. The selected provider writes thoughts for pets on any supported agent. Changing providers turns the feature off until you enable it again. Hatchery never sends a failed request to the other provider.

For AI replies, install Node.js, make sure Herdr can find `node` and `hc` on PATH and sign in to the chosen CLI. Use Claude Code (`claude`, native `claude.exe` on Windows) or a recent Codex CLI (`codex`, native or npm). Hatchery uses a temporary read-only Codex run with the default model and skips user configuration.

Local history shows active work time, pauses for input and resumed work. A finished turn means the agent stopped working. It does not certify that a build passed. With AI thoughts enabled, pets can report visible results or explain a decision in up to two short sentences. A new request for input gets priority at the next scheduled check. Needs you shows the explanation while that request is current.

Every 15 to 20 minutes, one visible local pet may send its nickname, species, rarity, traits, status, time in that status and up to 40 nonblank lines of terminal text to that provider. This may include sensitive material and counts toward provider usage. Only enable it if that sharing is appropriate.

AI thoughts skip idle agents, helpers, remote sessions and folded groups. After 10 minutes without input, thoughts wait for your return. Quiet hours pause them too. Sidebar thoughts and care notifications use the Top or Bottom position and size saved in Workspace. Click a thought to dismiss it or a care notice to visit the pet. AI thoughts expire after 20 seconds. Switch thoughts off to stop new calls. An already submitted request may finish. Check data/hatchery/thoughts.log under the Herdr home for completion and failure status. Three consecutive failures trigger an error bubble.

### Terminal companion

Choose **Workspace → Display & layout → Display location** for **Sidebar**, **Terminal**, **Both** or **Off**. Living Workspace and Balanced default to Both. Focus defaults to Sidebar. Off also switches off AI thoughts. Turning display back on does not reconnect a provider.

Choose **Size & position** in that row to edit the cards without a timer. The scaled layout uses sample content. Drag the terminal card to place it and drag its gold corner to resize it, or use the width and height buttons. The sidebar card follows the sidebar width. Choose Top or Bottom and one of three sizes. Both shows both cards.

**Save** applies your changes on this computer. **Cancel** discards them. Both return to Workspace. **Reset** restores the default sizes and positions in the editor until you choose Save or Cancel.

When a focused agent starts work, needs input, finishes or goes idle, its pet can appear in a small draggable window over the terminal. The message uses the agent status. It never types into the prompt. Drag the terminal card to save its position for future messages. Click × to dismiss or wait about eight seconds. AI lines stay for twelve seconds. The position is relative to the window and can overlap output. Switch to Sidebar if you want an unobstructed terminal.

Local reactions pause in quiet hours and while reading earlier terminal history. The local thoughts or task barks interval limits repeats of the same status for each chat. A hatch or evolution show takes priority. For a timed test outside Workspace, use **Ctrl+P → Hatchery | Pet thought preview**. Off disables the preview. The preview uses a sample line without contacting an AI provider or changing progress.

## Pet care

**Settings > Pet care (feeding and water)** is on by default. Turn it off to hide the controls and pause hunger, thirst and care reminders for all pets. Work still earns XP and treats. Turning it back on restores the saved meters and balance.

Open a pet's card and choose **Care**, or select the pet in **Collection**. A new task hatches an egg immediately. An egg already working at startup catches up after 60 seconds of work or at the first confirmed finish.

- Each pet starts with two free feeds. A meal gives 6 XP and Bright adds 2 XP to each of the next three finishes. Finish those tasks before feeding again.
- After the free meals, a feed costs two treats. Your pet earns one per completed task and one extra for at least 15 minutes of active work on that task. Waiting for input does not count. Older shared treats cover any shortfall. Swapping a pet moves its balance with it.
- Water is free and gives no XP. Pets get thirsty after 3 finishes and parched after 6. They get hungry after 4 and starving after 7. Click the reminder above the list to open care. These reminders run locally. Idle time costs nothing and there is no health or XP loss.
- Pet messages use a separate five-note chime. Quiet hours, mute, and individual and master volume settings apply. Try **Hatchery | Care message preview** with a hatched companion.
- Pin a chat using the left pin. Right-click a row to choose a bracket color. **Auto** restores the activity color.

## Controls

Choose **Workspace** beside the paw to change Hatchery. The gear at the bottom opens Herdr settings. **Colors** offers System, Light and Dark and shows the palettes available on this PC. Picking Paper while in Dark switches to Light. Appearance applies across layouts. Choose System to follow the operating system again. **Layout** switches the entire Herdr layout.

- Click a pet for its card. Click the agent text to focus its tab.
- Right-click the agent row and choose **Rename** to change the chat tab title. The pet keeps its nickname. Click any Timeline heading to collapse or expand that group. Hatchery remembers your choices.
- Right-click a row and choose **Swap pet** to see every available companion, including duplicates. Incubated pets and pets from closed terminals are available. Choosing it frees the current pet for another agent. Both keep their nickname and XP. Retired elders stay archived. Your agent keeps its volume and retirement bonuses.
- **Hide agent type** removes program icons and names. Use settings, the Agents menu or the command palette to restore them.
- Open **Collection** from the species count. Click outside Collection or a pet card to dismiss it. Two treats give 6 XP and a boost on the next three finishes. **Elders** previews each family and its three forms.
- Switch back to your previous layout at any time.


## Lantern Vale Outfitters

Open **Outfitters** above town or click the **Shop** beside the bridge. Narrow docks say **Shop**. Use the arrows to choose a resident and select an item to try it on. **Get & equip** spends Sparks once. Everyone can then wear that item from **Wardrobe**, even when it leaves the shop. Choose **Take off** to remove it. Your gear appears on pixel pets and as a badge on illustrated cards.

Sparks are earned through work. No purchases or account needed.

| Work | Sparks |
| --- | ---: |
| Finish a task | 5 |
| Finish after at least 15 active minutes | 15 instead of 5 |
| Discover a new family | 25 |
| Evolve a pet | 50 |
| Finish three tasks in one day | 15 extra |

Six everyday items rotate at local midnight alongside seasonal gear. A lucky outing can unlock an item directly. Outfits have no effect on XP, care or breeding.

### Village calendar

In **Outfitters > Calendar**, choose Automatic, Custom or Off. Custom previews Christmas, New Year, Winter, Spring, Easter, Summer, Autumn and Halloween. Off restores ordinary town scenery. Manual weather still takes priority. Rewards and inventory always follow the local date.

- **December** brings a communal tree. Each new finish adds one ornament until the village lights up at 100. Click the glowing star to see your daily gift from December 1 through 25. The gift melody follows sound and quiet-hour settings.
- **Hatchery > Solstice** lets you pair adult or elder Emberill and Frostwick once each December. Eight finishes hatch an Aurora Frostwick and unlock Polar lights for the whole wardrobe. The egg can finish after December and leaves the regular nest available. This variant shares Frostwick's family slot.
- **Spring egg hunt** runs March 22 through April 25. Click three little eggs in town for 10 Sparks each, once per year.

Click the tree in town or choose **Outfitters > Calendar > Visit tree & ornaments**. The latest ornament flies up from the presents. Select any ornament to see the resident, chat title, village job, finish time and active minutes saved locally with it. Older ornaments keep their place and get distinct designs without inventing a work history. **Replay arrival** spends nothing. You can revisit past trees after a new December starts.

Open the **Ornament book** to browse 25 designs. Pick an owned design to find its latest appearance, or pick a silhouette to see when it unlocks. On each December tree, the first five finishes give five different Common ornaments. Uncommon designs start at 8 finishes, Rare at 25, Epic at 50 and Legendary at 76. The 100th finish unlocks the Star of the Vale. Repeats carry their own stories. Every job counts toward every tier.

Click seasonal decorations such as the snowman or pumpkin for an illustrated scene. At night the tree and roof lights twinkle. Reduced motion keeps the lights steady and skips the arrival animation.

## Village jobs

Click any resident or worksite for a close-up with a detailed portrait, XP, traits, care, job count and a link to the live chat. When care is enabled, use **Feed** or **Water** on the live view. The town selection bar also has both buttons when space allows. **Till**, **Plant**, **Irrigate**, **Repair** and **Harvest** preview that job on the selected pet. Click **Live** to go back. Try **Hatchery | Town jobs demo** even before your first hatch.

The work type is an illustration. A fix in the title suggests roof repair, features suggest planting, checks suggest watering, cleanup suggests tilling and builds suggest harvesting. Without a title clue, the town rotates jobs. This uses Herdr metadata only. No screen reads or provider calls for jobs. The four markers show illustrated steps, never build percentages or a pass/fail verdict. Work pauses for input. Only an observed finish completes a work assignment. **Pet thoughts** has separate permissions.

## Inside the village

Click a building or its sign. The Hatchery has scrollable shelves. Pick a chat egg to inspect it or the town egg to spend warmth. A bouncing egg marks a ready nest. Chat eggs and town eggs share a centered reveal. Click outside or press Esc to dismiss it, skip to the newborn, or choose Meet to view its card. Automatic reveals close after eight seconds. Try **Hatchery | Incubator hatch preview** without spending warmth. In Collection, select a portrait to see its card or elder. Open full collection shows the family grid. The Journal has chapters for village progress, milestones and notices. Choose an entry to visit its resident. The latest hunger or thirst notice offers Feed or Water while the pet still needs it. Free feeds come first, then feeding costs two treats. Water is free.

Look for an activity icon above a cottage or drifting Zs for a nap. Click a resident for a closer look. Pets cook, watch fish or TV, walk, read and sleep. Use **Preview next activity** and **Live** inside a cottage. Idle pets can visit the gardens, orchard or riverbank, or meet another resident to share stories. Work and requests for input take priority.

With Pet care enabled, an outing can turn up a treat for that pet or refill its water. Check Milestones in the Journal. The town can find up to two items per local day, at least 30 minutes apart. There is no offline catch-up. Outings do not change task counts, warmth or XP.

Open **Town works** in the Journal to see five landmarks and their requirements. Finished jobs build them permanently. A Help badge means a real agent needs input. Free and Visit indicate leisure. Weather follows a local half-hour cycle. Choose a manual setting or Clear in Workspace. Reduce motion keeps the ready egg still.

## Home time

After a finish, watch the celebration and the walk home. Idle and disconnected companions occupy the existing village huts. Only the six side cottages house pets. The three named buildings and the background roofs are never homes. Each neighborhood fills the six cottages before sharing rooms. A red dot on the close-up map marks your pet. Click a pet above a roof with drifting Zs to peek inside. A working agent heads back outside. Blocked agents stay at their plots. Cottage activities leave agent sessions and progress unchanged. Use **Hatchery | Visit a resident at home** to find a resting companion.
