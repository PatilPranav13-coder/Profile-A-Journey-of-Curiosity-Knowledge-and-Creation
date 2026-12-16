# The Pranav Experience
## A Journey of Curiosity, Knowledge and Creation

Explore a 3D city, solve five challenges in sequence and unlock seven stories about Pranav Patil.

[Open the games](https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/)

Choose **Start Journey** on the home page to replay the campaign from Level 1 without changing saved progress. The replay exists only for the current visit; leaving or refreshing restores the saved level count, checkpoints, cleared obstacles and viewed pages. Use **Continue saved journey** to resume the saved checkpoint or an unfinished story. Walk into the Beginning pavilion and interact with its glowing portal to start Skyway. Later challenges begin at their active pavilions. Winning a challenge unlocks its story; all stories assigned to that level must be read before the next game unlocks. **Replay** opens a cleared game without changing saved progress. The **Games** button returns home.

### Your journey

Win a game to open its stories and unlock the next game. The photo marker shows the active game or story. Each stop labels whether its game is current, won, unread, fully read, next or locked. During Skyway, the ring tracks completed sectors; after a win, it tracks pages viewed for the active story. The tracker counts each story once, after every page has been viewed. Select a completed level to reread its stories without replaying the game.

### Level guide

| Level | Task | Stories earned |
| --- | --- | --- |
| 1 · The Beginning | Run the Skyway, collect twelve stars and jump over gold bars | The Beginning |
| 2 · The Academy | Match three pairs, then six. Each deck has one two-second scan | The Academy and The Curiosity Centre |
| 3 · Research & Innovation | Power the 3×3 circuit and the branching 4×4 board. Gold contacts stay fixed | Research & Innovation and the project collection |
| 4 · The Archive | Repeat three notes, then four. Reverse five notes and decide how to handle a flawed prototype | The Heritage Archives and The Principles Archive |
| 5 · Inner Strength | Clear four waves of robots in Pulse Arena | My Future Ambitions |

Turn the illustrated pages with topic tabs, arrows or a swipe. The bottom button moves through each page and story, then starts the next game after a win. Use the journal to read earned stories and replay any cleared challenge. Practice runs leave your original progress intact.

The moon and sun switch the interface and the city lighting. The default follows the device's color preference. Sound is optional and starts off. Theme, sound and the arena best score are saved locally.

Each browser saves completed tasks, completed Skyway sectors, cleared robots and viewed pages under `pranav-experience-levels-v1`. Previous wins still count. Earlier versions did not record which pages you viewed. Puzzles restart when closed.

### Skyway controls

Press Start run or W to set off. A and D, left and right arrows or the on-screen arrows move one lane at a time. Jump with Space or the Jump button when it turns gold. Choose Cruise for more time. Pause with S or the pause button. A miss resets the streak and lets you retry that gate. Each set of four stars saves a checkpoint. Earlier saves with one or two stars resume at the corresponding checkpoint.

### Run locally
Node.js 20+ is recommended for the checks. No package installation is required for the game itself.

```bash
python -m http.server 8000
```

Open http://localhost:8000. If the browser cannot load Three.js from jsDelivr or initialize WebGL, all five games switch to local 2D rendering. The 2D arena uses four waves of moving targets and the same 20 saved clears. Free exploration requires the 3D engine. The game uses ES modules and must be served over HTTP rather than opened directly as a `file://` URL.

### Controls
- **WASD / arrow keys:** move
- **Mouse or touch drag on the 3D view:** rotate camera
- **E:** interact with a nearby chapter or archive
- **J / Journal button:** view discoveries and progress
- **Escape:** close story panels
- **Touch controls:** use the on-screen directional pad on small screens

### Validate
```bash
npm run check
```

This runs JavaScript syntax checks and progression unit tests.

### Technology
- Three.js 0.187.0 (ES module from jsDelivr)
- Vanilla JavaScript, HTML and CSS
- Node's built-in test runner
- No backend or build step required

### Game integrity
The project distinguishes prototypes, research experiments, conceptual proposals and longer-term ambitions. The game should never describe an unimplemented research concept as a validated system. Historical content should distinguish evidence, scholarly interpretation and unanswered questions.

### Publishing with GitHub Pages
The repository has a syntax-validation workflow. To publish the static site, enable GitHub Pages in **Settings → Pages**, then choose **Deploy from a branch**, branch `main`, folder `/(root)`, and save.

Expected address:
https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/

### Security
See [SECURITY.md](./SECURITY.md) for the browser security policy, trusted-link rules, saved-progress validation and remaining deployment risks. Run `npm run check` to execute syntax, progression and security regression tests.

Progress is stored in browser LocalStorage. It is visitor-controlled and must never be treated as authentication, authorisation or a server-side entitlement. Three.js is pinned to 0.187.0 on jsDelivr; for higher assurance, vendor the reviewed module and serve it from the same origin.

GitHub Pages does not let this repository configure arbitrary HTTP response headers. See SECURITY.md for controls that require a hosting provider or reverse proxy.


### Level 05 — Pulse Arena

Move with WASD, the arrow keys or touch controls. Click or tap a bot to fire a pulse. On desktop you can hold the left button to fire, right-drag to turn, or choose Mouse look to follow the cursor. Escape releases the mouse. In mouse look, use the crosshair and hold the mouse button or Space. On phones, drag to turn, tap a robot or hold Fire for the center of the screen. Blue arrows at the edges point toward off-screen robots. Tap one to turn or use Recenter to restore the starting view.

Sidestep the pink orbs and use cover to protect your five shield points. If you run out of shields, you return to the starting spot and lose up to 150 points. Previous clears are kept. Watch the gold ring close before a pulse. The robot picks its destination when the ring appears. Move after the cue to dodge. Chain hits for more points. The twenty robots represent the named inner obstacles in the profile. Defeating all twenty unlocks the last story.

| Enemy | Behavior |
| --- | --- |
| Scout | Patrols a lane and gives a long warning |
| Skater | Changes direction after a near miss |
| Guard | Has an armor ring and reacts when hit |
| Warden | Appears in wave four with two armor rings and a three-pulse fan |

The later waves anticipate movement, so change direction after a warning. A broken shield costs points but preserves clears. When you return to a partly cleared wave, the remaining opponents keep their roles.

### Surface detail and lighting
The game generates its own texture maps on demand for the plaza, foliage, explorer and arena. Larger devices use bump mapping. Compact devices share the same color textures with less filtering and no bump pass. The texture cache belongs to the renderer, so unloading a pavilion or removing a bot keeps reusable maps available. Path lamps, plants and the arena skyline use instancing. Night mode lights the windows and lamps.

### Startup-performance architecture (v0.5.0)
- The opening page does not create a WebGL context while the initial HTML and JavaScript are loading.
- Every visit starts on Home. The visitor chooses **Start Journey** to enter the world; saved progress is resumed only after that click.
- Level 1 starts outside the Beginning pavilion. The visitor must enter the structure and activate its portal before Skyway begins.
- Three.js 0.187.0 is dynamically imported after app boot, with a timeout fallback to the local 2D renderer.
- The city is generated on demand after that click; the loading overlay reports real startup stages and elapsed time.
- Level 05's training arena and robot waves are created only when the player enters that mission.
- Repeated city buildings, windows, trees and colonnade pieces use `InstancedMesh`; shared box/cylinder geometries reduce geometry allocation.
- Canvas nameplates are smaller, and renderer pixel ratio/antialiasing adapt to lower-power devices.
- The game records the measured first interactive startup duration in `window.__PRANAV_STARTUP__` and the browser console. The 10-second value is a target, not a guaranteed SLA; actual performance depends on connection, CDN response, browser and device.


### Proximity-based world streaming (v0.6.0)
- Chapter pavilions are independent chunks: loaded within 32 world units of the player and unloaded after moving beyond 44 units.
- Background buildings, windows, trees and the perimeter colonnade are partitioned into 24×24 world cells. Cells are loaded when their nearest edge is within 30 units and unloaded beyond 42 units.
- The different load/unload radii provide hysteresis and prevent constant rebuilds at the boundary.
- Streaming checks run after the player moves roughly 4 world units, not on every render frame.
- Unloaded chunk objects are removed from the scene and their owned geometries, materials and canvas textures are disposed. Shared geometry caches are retained.
- Level 05 is a separate region. Its arena is created on entry; city chunks are removed while the mission is active, then the arena is disposed on exit.
- Current runtime visibility can be inspected through `window.__PRANAV_STREAMING__`. It reports active chunk counts and the current region.


### Persistent level timeline (v0.12.0)
- A single vertical five-level rail remains visible while the visitor plays a game or reads its unlocked story.
- The portrait marker starts on Level 1 and tracks the active game/story checkpoint, not merely the next unlocked level.
- Each level follows the same sequence: complete its game, read all stories assigned to it, then enter the next game.
- Returning visitors resume an unread story before advancing to the next game.
- The five game levels are Skyway, Orbit Match, Power Grid, Echo Chamber and Pulse Arena; together they unlock seven stories.


### Gameplay bug fixes (v0.13.0)
- Skyway Start and Pause are explicit state commands; pressing Pause repeatedly cannot resume a stopped run.
- The Skyway start/pause button updates its action as its label changes.
- The Skyway End Practice control returns to the level menu and disposes the active run.
- Interacting with an unlocked level's task or the Level 05 gate checks for unfinished story pages first, preventing a city interaction from skipping the information checkpoint.


### Project links
Project cards provide a live deployment link when one is verified, plus a separate repository link. Projects without a verified public deployment link use their repository README as the project overview. Private repositories remain labelled private.


### Non-destructive journey replay (v0.16.0)
- **Start Journey** begins a temporary replay from Level 1 without deleting or overwriting the saved journey.
- Replay wins and page reads advance the temporary campaign so every level and story can be experienced in order.
- Returning Home restores the saved campaign. **Continue saved journey** resumes its saved story or next uncompleted level.
- Refreshing during a replay loads the original saved progress because replay changes are never written to LocalStorage.


### Journey completion résumé finale (v0.17.0)
After Level 5 is won and the final unlocked story has been read, the experience opens an in-theme celebration and an integrated résumé. It uses the site's existing portrait, presents the November 2026 Global Immersion résumé content as responsive HTML sections, includes project links where public repositories are available, and offers a Back to Home action. The celebration uses a short canvas confetti effect and respects reduced-motion settings.
