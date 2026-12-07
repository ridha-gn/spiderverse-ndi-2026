# « Lien direct » — a direct link between the visitors of a shared visit

Date: 2026-12-07 · Module: `src/app/immersion/` (national subject, 3D visit) · Approved by the user in chat
(« Yes, build it », with a free outside STUN server).

## Why

Measured on production: every move of « Le Mur à deux » and every step of a companion goes through the server
(function in `iad1`, database in `us-east-1`; about 190 ms per request), so it reaches the others after about
0.5 s. With that lag a ball is more than 60 px apart on the two screens 43 % of the time (10 % without lag).
The user also asked for voice chat, text chat, up to four visitors together, and characters that move without
delay. All four need the same thing: the browsers talking to each other directly.

## What

A WebRTC mesh between the visitors of one visit (four at most, so six links at most).

- **Signalling** rides the presence request the visit already makes: a new `signal` jsonb column on
  `visit_presence` (migration 0006). Each visitor posts `{ v, id, to: { [seat]: { for, kind, n, sdp } }, said }`;
  the server gives each visitor only the message addressed to their seat. One offer and one answer per pair
  (no trickle: the SDP is posted once ICE gathering is done or after 2 s). The lower seat offers.
- **One negotiation for everything**: two data channels (`etat`: unordered, no retransmit, for poses and the
  game; `texte`: reliable, for chat) and one audio transceiver. The microphone is turned on and off with
  `replaceTrack`, without negotiating again.
- **Over the link**: poses 15 times a second while moving (characters drawn 100 ms in the past instead of
  320 ms); the duo post 30 times a second and at once on a save; chat messages; who has their microphone on.
- **Fallback**: a pair that cannot link (a network that blocks it, or the switch off) keeps today's path
  through the server for positions and the game. Chat also goes through the presence post (`said`: the last
  five messages, 20 s), so it works for everyone. Voice needs the direct link.
- **Voice**: off until the visitor presses « Micro ». Echo cancellation and noise suppression asked from the
  browser. Each companion's voice plays in a hidden `<audio>`; « Couper les voix » mutes them.
- **Mur à deux** stays a two-player match; the others in the visit watch it on the wall.
- **Labels**: « Visiter à deux » becomes « Visiter à 4 » (the visit always took four).

## Privacy and security (Conforme by design)

- STUN: `stun.cloudflare.com` (free, no account). It sees the visitor's IP address, nothing else, and only
  while they are in a shared visit. Declared in `legal.ts` (third parties + the « visite » processing).
- Peers learn each other's IP address (inherent to a direct link). Declared.
- The microphone is asked for only on « Micro ». `Permissions-Policy` goes from `microphone=()` to
  `microphone=(self)` (shared file `src/lib/security-headers.ts`).
- Voice and direct messages never touch our server. Chat's fallback copy lives at most 20 s in the visitor's
  presence row.
- Everything received from a peer is checked like what comes from the server (`checkPose`, `checkGame`,
  chat text cut to 240 characters and shown as text).
- Switch: `LIEN_DIRECT=off` (Vercel env) turns signalling off; everything falls back to the server path.

## Approaches considered

1. **WebRTC mesh, signalling over presence (chosen).** No new service of ours, no cost, lowest latency.
2. Faster polling of the server. Cannot go under about 250 ms, costs function invocations, no voice.
3. A hosted real-time service (Ably, LiveKit…). Paid or account-bound, a third party that sees the content.

## Plan (one commit each, tests first where the logic is pure)

1. Server: `checkSignal`, store (`signal` column, missing-column retry), route (`direct` flag, switch), migration 0006.
2. `_lib/direct/mesh.ts`: the link state machine over an injected peer factory (offer/answer, timeouts,
   retries, peer id change, messages, chat with de-duplication). Unit tests with a fake factory.
3. `_lib/direct/rtc.ts`: the real `RTCPeerConnection` factory (browser only).
4. Wiring in `VisiteADeux.tsx`: presence carries `signal`; poses, game, chat and microphone over the mesh;
   `duo-link` hears direct posts and stops the 150 ms cadence when the partner is direct; avatars take direct poses.
5. UI: link state per companion, « Micro », « Couper les voix », chat panel. 360 px, keyboard, screen reader.
6. `legal.ts`, security headers, « Visiter à 4 » labels, README.
7. Real check: three browsers with a fake microphone — link up, game over the link, chat, voice, fallback
   with the switch off. Then the four checks and the PR (with the SQL line to run first).

## Left to the builder / not in scope

No TURN relay (it would cost money or need an account): about one network in ten will stay on the server
path. No recording, no moderation (private visits between friends). Mobile browsers: works where WebRTC does.
