# « curl-moi ça » — the museum in a terminal

Challenge (Niort Tech): the jury runs `curl -sL --max-time 10 https://spiderverse-ndi.xyz` and must get a
readable text version of the site, laid out on 80 columns. A browser at the same address still gets the
normal site. Same app, same content, another client.

## How it works

1. `src/proxy.ts` runs before every page address (not `/api`, `/admin`, `/_next`, or files with an extension).
2. `src/app/terminal/client.ts` → `wantsText()` decides who is asking:
   - User-Agent starting with curl, wget, httpie, xh, aria2, PowerShell… → text;
   - `Accept` with `text/plain` and without `text/html` → text;
   - `?format=texte` → text (handy to show it in a browser);
   - Next.js background requests (`rsc`, `next-router-prefetch` headers) → never text.
3. Text requests are rewritten to `/terminal/<same path>` — the route
   `src/app/terminal/[[...path]]/route.ts` — so the address the jury typed does not change.
4. `src/app/terminal/render.ts` builds the page from `src/content/museum.ts` and `sources.ts`
   (the same data as the web pages). Answers `text/plain; charset=utf-8`, `Vary: User-Agent, Accept`,
   `Cache-Control: no-store`. Unknown addresses get a text 404 with a way back.

The visit works fully in the terminal: each page ends with the next `curl` command to type. Souvenirs
are answered by number (`/salles/espace/espace-f1/1`); a browser opening such an address is redirected
to the souvenir on the room page. The ticket is shared with `/billet?s=id,id`.

## Rules kept

- Max 80 columns (only a lone URL or `curl` command may be longer); no trailing spaces; no HTML.
- French text with « guillemets »; non-breaking spaces keep « : » with its word when wrapping.
- Souvenirs are labelled « Souvenir du futur — imaginé »; real exhibits show their source.

## Test it

```bash
curl -sL http://localhost:3000/              # dev server
curl -sL http://localhost:3000/salles/espace
curl -sL http://localhost:3000/nulle-part   # text 404
```

On Windows use `curl.exe` (in PowerShell `curl` is an alias for `Invoke-WebRequest`). In a browser:
`/?format=texte` or `/terminal/salles`. Unit tests: `src/app/terminal/*.test.ts`.
Before the Night ends, test production with the real curl from another network (e.g. a phone hotspot).
