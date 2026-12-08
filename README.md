# The Pranav Experience
## A Journey of Curiosity, Knowledge and Creation

An interactive 3D story-world that introduces Pranav Patil through exploration, quests, conversations and puzzles.

### Current build
The first playable foundation is a browser-based Three.js experience:
- Third-person exploration in a stylised Pune-inspired central plaza.
- Six discoverable chapter portals: Beginning, Academy, Curiosity, Research & Innovation, Heritage Archives, and The Future.
- Keyboard movement (WASD / arrow keys), mouse camera orbit, touch-friendly on-screen controls.
- Interactable chapter markers, journal entries, discovery progress and a guided opening quest.
- A logic puzzle that unlocks the Research & Innovation chapter.
- Profile and project stories based on the creator's supplied biography and GitHub repositories.

### Run locally
Use a local static server (ES modules require HTTP):
```bash
python -m http.server 8000
```
Open http://localhost:8000.

### Controls
- WASD / arrow keys: move
- Mouse drag: orbit camera
- E: interact with the nearest discovery
- Escape: close the current panel

### Technology
- Three.js (loaded as an ES module from a CDN)
- Vanilla JavaScript, HTML and CSS
- No backend or build step required for this first prototype

### Project principles
This is a personal story experience, not a conventional résumé. The game distinguishes current prototypes, research experiments, proposals and long-term ambitions. It should remain honest about project maturity and preserve the creator's emphasis on curiosity, research, ethics, empathy and contributing to India's future.

### Next development
Potential next upgrades include detailed chapter-specific environments, character animation, audio, accessibility settings, saved progress, more substantial puzzles and a deployable static hosting workflow.
