---
"@effing/dev": patch
---

Upgrade `react-router` and `@react-router/*` to 7.18.7, which fixes prototype pollution in the turbo-stream deserializer and an unauthenticated denial of service during SSR in the dev server. An fn that fails mid-stream is now logged by React Router itself, with the error but without the request URL.
