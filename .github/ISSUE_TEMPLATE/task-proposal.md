---
name: Task proposal
about: Propose a new exam task for a future bench version
labels: task-proposal
---
New tasks land as bench version bumps, never silently mid-version. A proposal
needs:

- **The capability it separates** — one sentence on what a tool WITHOUT this
  capability cannot do
- **Fixture sketch** — page(s) on the fixture origins, deterministic content
  derived from the per-run nonce
- **Server-truth pass check** — the exact endpoint payload that counts
- **Why it cannot be passed without the capability** — what the shortcut would
  be, and why the design defeats it
