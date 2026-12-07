// « Visiter à deux »: about four times a second while anyone moves, each tab sends where its visitor is and gets
// back where the others are. One request does both, to spend as few as possible of the host's free allowance.
// During « Le Mur à deux » the same request carries each player's side of the match (`game`), and the reply the
// server's time (`now`), on which both PCs set their match clock. `MUR_A_DEUX=off` turns the game off (`duo`).
// It also carries what two browsers need to link up directly (`signal`: WebRTC offers and answers, and the chat's
// copy for the pairs that cannot link). `LIEN_DIRECT=off` turns that off (`direct`): everything stays on this path.

import { checkGame, checkPose, checkSignal } from "@/app/immersion/_lib/visite";
import { guardSeat, json, refusal, visitBody } from "@/app/immersion/_lib/server/visite-http";
import { presenceStore } from "@/app/immersion/_lib/server/visite-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visite à deux · API", async (request: Request) => {
  const asked = await visitBody(request, { token: true, game: true });
  if (asked instanceof Response) return asked;
  const refused = guardSeat(request, asked.token);
  if (refused) return refused;
  const pose = checkPose(asked.fields.pose);
  if (!pose) return json({ error: "Position illisible." }, 400);
  const game = checkGame(asked.fields.game);
  if (game === "invalid") return json({ error: "Partie illisible." }, 400);
  const signal = checkSignal(asked.fields.signal);
  if (signal === "invalid") return json({ error: "Signal illisible." }, 400);
  const on = process.env.MUR_A_DEUX !== "off";
  const direct = process.env.LIEN_DIRECT !== "off";
  const updated = await presenceStore().update(asked.code, asked.token, pose, new Date(), on ? game : null, direct ? signal : null);
  if (!updated.ok) return refusal(updated.reason);
  return json({ seat: updated.seat, companions: updated.companions, now: Date.now(), duo: on && updated.game, direct: direct && updated.signal });
});
