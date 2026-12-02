# Challenge « curl-moi ça » — the museum in a terminal

Spec: `docs/CURL_CHALLENGE_SPEC.md` · Address: https://curl-moi-ca.spiderverse-ndi.xyz

`curl -sL https://curl-moi-ca.spiderverse-ndi.xyz` gives the museum as text on 80 columns; a browser
at the same address gets the normal site.

## Where the code lives

| File | What it does |
|---|---|
| `src/app/terminal/client.ts` | Who is asking: curl, wget… or a browser (User-Agent, Accept) |
| `src/app/terminal/render.ts` | The text pages, built from the museum's content (`src/content/`) |
| `src/app/terminal/art.ts` | The big fading title and the room drawings |
| `src/app/terminal/[[...path]]/route.ts` | Answers `text/plain` |
| `src/proxy.ts` (shared) | Sends terminal clients to the route above, at the same address |

## Link with the museum

Same rooms, exhibits, questions and sources as the museum: nothing is copied, `render.ts` reads
`src/content/museum.ts` and `src/content/sources.ts`.

## Git

Changes to this challenge go on their own branch and pull request, with commits labelled `terminal`
(e.g. `feat(terminal): …`). See CLAUDE.md §2.
