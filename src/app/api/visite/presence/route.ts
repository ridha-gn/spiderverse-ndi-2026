// « Visiter à deux »: about four times a second while anyone moves, each tab sends where its visitor is and gets
// back where the others are. One request does both, to spend as few as possible of the host's free allowance.

import { checkPose } from "@/app/immersion/_lib/visite";
import { guardSeat, json, refusal, visitBody } from "@/app/immersion/_lib/server/visite-http";
import { presenceStore } from "@/app/immersion/_lib/server/visite-store";
import { withLogging } from "@/lib/logger";

export const dynamic = "force-dynamic";

export const POST = withLogging("Musée · Visite à deux · API", async (request: Request) => {
  const asked = await visitBody(request, { token: true });
  if (asked instanceof Response) return asked;
  const refused = guardSeat(request, asked.token);
  if (refused) return refused;
  const pose = checkPose(asked.fields.pose);
  if (!pose) return json({ error: "Position illisible." }, 400);
  const updated = await presenceStore().update(asked.code, asked.token, pose, new Date());
  if (!updated.ok) return refusal(updated.reason);
  return json({ seat: updated.seat, companions: updated.companions });
});
