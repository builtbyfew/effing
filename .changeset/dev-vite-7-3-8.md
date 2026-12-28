---
"@effing/dev": patch
---

Require Vite 7.3.8 or later, which fixes a remote code execution advisory for network-exposed Vite dev servers (GHSA-p4f5-76q4-ffq7). `effing dev` runs Vite in middleware mode without serving Vite's own HTTP or WebSocket endpoints, and its own server binds to 127.0.0.1 by default, so it was not exposed in its default setup, but the fixed version is now the minimum.
