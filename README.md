# The Pranav Experience
## A Journey of Curiosity, Knowledge and Creation

Explore a 3D city, solve five challenges in sequence and unlock seven stories about Pranav Patil.

### Level guide

| Level | Task | Stories earned |
| --- | --- | --- |
| 01 | Follow the path through three gold stars | The Beginning |
| 02 | Match three pairs of cards at the Academy | The Academy and The Curiosity Centre |
| 03 | Put the four prototype steps in order | Research & Innovation and the project notebook |
| 04 | Solve the Archive reflection at the pool | The Heritage Archives and The Principles Archive |
| 05 | Tag all 20 inner obstacles in the training ground | My Future Ambitions |

After a task, read the stories and use the button at the bottom to start the next level. The journal reopens earned stories. The path button returns you to the approach to your current task. It never completes a task.

Each browser saves completed levels, collected stars and cleared obstacles under `pranav-experience-levels-v1`. The older free-exploration save is left untouched. The memory and prototype puzzles restart when closed.

### Run locally
Node.js 20+ is recommended for the checks. No package installation is required for the game itself.

```bash
python -m http.server 8000
```

Open http://localhost:8000. Loading the Three.js modules from jsDelivr requires an internet connection. The game uses ES modules and must be served over HTTP rather than opened directly as a `file://` URL.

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


### Level 05 — Inner Strength
The interactive training ground contains 20 roaming, named obstacle figures representing challenges such as fear, lack of confidence and self-doubt. Use WASD to move, drag to aim, and click or press Space to tag targets. Arena cover blocks movement and line-of-sight. Each cleared target is saved locally. Only a validated 20/20 clear unlocks **My Future Ambitions**.

### Startup-performance architecture (v0.5.0)
- The opening page does not import Three.js or create a WebGL context.
- Three.js 0.187.0 is dynamically imported only after the visitor selects **Enter the experience**.
- The city is generated on demand after that click; the loading overlay reports real startup stages and elapsed time.
- Level 05's training arena and twenty obstacle characters are created only when the player enters that mission.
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
