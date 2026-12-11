# The Pranav Experience
## A Journey of Curiosity, Knowledge and Creation

An interactive, browser-based 3D story world introducing Pranav Patil through exploration, chapter discoveries, a central values puzzle and a project archive.

### First playable build
- Third-person exploration in a stylised Pune-inspired architectural plaza.
- Seven story chapters: The Beginning, The Academy, The Curiosity Centre, Research & Innovation, The Heritage Archives, The Principles Archive, and The Future.
- Keyboard and touch movement, mouse camera orbit, proximity-based interactions and simple collision boundaries.
- A central Archive monument that becomes interactive after four of the six open chapters are discovered.
- An ethics and empathy reflection puzzle that unlocks The Future.
- A project notebook with descriptions, maturity labels and links to the GitHub repositories.
- An explorer's journal with chapter and puzzle progress.
- Browser-local progress saving with validation of saved data.
- Reduced rendering while the intro screen or story panels are open.

### Run locally
Node.js 20+ is recommended for the checks. No package installation is required for the game itself.

```bash
python -m http.server 8000
```

Open http://localhost:8000. The Three.js module is loaded from jsDelivr, and Google Fonts load from Google Fonts, so those enhancements require internet access. The game uses ES modules and must be served over HTTP rather than opened directly as a `file://` URL.

### Controls
- **WASD / arrow keys:** move
- **Mouse or touch drag on the 3D view:** rotate camera
- **E:** interact with a nearby chapter or archive
- **Journal button:** view discoveries and progress
- **Escape:** close story panels
- **Touch controls:** use the on-screen directional pad on small screens

### Validate
```bash
npm run check
```

This runs JavaScript syntax checks and progression unit tests.

### Technology
- Three.js 0.170 (ES module from jsDelivr)
- Vanilla JavaScript, HTML and CSS
- Node's built-in test runner
- No backend or build step required

### Game integrity
The project distinguishes prototypes, research experiments, conceptual proposals and longer-term ambitions. The game should never describe an unimplemented research concept as a validated system. Historical content should distinguish evidence, scholarly interpretation and unanswered questions.

### Publishing with GitHub Pages
The repository has a syntax-validation workflow. To publish the static site, enable GitHub Pages in **Settings → Pages**, then choose **Deploy from a branch**, branch `main`, folder `/(root)`, and save.

Expected address:
https://patilpranav13-coder.github.io/Profile-A-Journey-of-Curiosity-Knowledge-and-Creation/

### Current limitations
This is an early procedural 3D prototype, not a finished commercial game. It currently uses geometric character and environment models, one reflection puzzle, a single hub environment and no music or voice acting. Three.js 0.187.0 is pinned to jsDelivr; fonts use system defaults. The next meaningful upgrade is bespoke chapter environments, polished character animation, richer quest design, accessible settings and actual browser/device playtesting.


### Security
See [SECURITY.md](./SECURITY.md) for the browser security policy, trusted-link rules, saved-progress validation and remaining deployment risks. Run `npm run check` to execute syntax, progression and security regression tests.

Progress is stored in browser LocalStorage. It is visitor-controlled and must never be treated as authentication, authorisation or a server-side entitlement. Three.js is pinned to 0.187.0 on jsDelivr; for higher assurance, vendor the reviewed module and serve it from the same origin.

GitHub Pages does not let this repository configure arbitrary HTTP response headers. See SECURITY.md for controls that require a hosting provider or reverse proxy.


### Level 05 — Inner Strength
The interactive training ground contains 20 roaming, named obstacle figures representing challenges such as fear, lack of confidence and self-doubt. Use WASD to move, drag to aim, and click or press Space to tag targets. Arena cover blocks movement and line-of-sight. Each cleared target is saved locally. Only a validated 20/20 clear unlocks **My Future Ambitions**.


### Level 05 progression and runtime
The Inner Strength gate is locked until the Archive reflection has been solved. Entering the training ground then clears twenty named obstacles; only after all twenty are cleared does Level 05 unlock the My Future Ambitions chapter. The render loop runs only during active gameplay, pauses for story panels and hidden browser tabs, and resumes on return. Training shots are limited to the training arena's raycast distance.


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
