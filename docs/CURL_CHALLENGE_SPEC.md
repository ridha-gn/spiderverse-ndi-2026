# « curl-moi ça » — the museum in a terminal

Challenge (Niort Tech): the jury runs `curl -sL --max-time 10 https://spiderverse-ndi.xyz` and must get a
readable text version of the site, laid out on 80 columns. A browser at the same address still gets the
normal site. Same app, same content, another client.

Our own subdomain for this challenge: `https://curl-moi-ca.spiderverse-ndi.xyz` (same behaviour as the main
domain: text for curl, the museum for a browser).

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
to the souvenir on the room page.

## What makes it memorable (`src/app/terminal/art.ts`)

- The home page shows « LE MUSÉE / QUI S’EFFACE » in big block letters; the second line dissolves
  (█ → ▓ → ▒ → ░). Each room has a small drawing beside its introduction (rocket, heart, planet, screen,
  people holding hands). Drawn by the team, plain characters only.
- Souvenirs not yet saved are shown faded: letters are missing (`La p_emièr_ sa_ade ░▒░`). The fade is
  fixed for each title (no randomness), so the jury always sees the same thing. A right answer shows the
  title coming back, then the full souvenir.
- Exhibits and souvenirs sit in frames (`┌─┐ │ └─┘`); the header shows a progress bar
  `Souvenirs sauvés ██░░░░░░░░ 2/10`.
- Rooms are short: one line and one command per real exhibit; `/salles/<salle>/<id>` shows its full text.
  Sources are cited « [1] » and listed with their full address at the bottom of the page.

## Progress without memory

A terminal keeps nothing between two commands, so the saved souvenirs travel in the address:
`?s=espace-f1,sante-f2` (the same format as the web ticket). After a right answer, every command on the
page carries the new list, quoted with double quotes (works in bash, zsh, PowerShell and cmd). Unknown or
repeated ids are ignored.

## Rules kept

- Max 80 columns (only a lone URL or `curl` command may be longer); no trailing spaces; no HTML.
- Every frame is exactly 80 columns and closed (tested).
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
