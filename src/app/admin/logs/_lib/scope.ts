import { cookies } from "next/headers";

// While a juror plays the timed scenario, the dashboard shows only the data
// seeded for *their* run (scenario_id = cookie value). Otherwise it shows the
// real logs of the app (scenario_id is null). Two jurors never see each
// other's scenario, and seeded data never pollutes the real dashboard.

export const SCENARIO_COOKIE = "ndi_scenario";

export type Scope = { scenarioId: string | null };

export async function getScope(): Promise<Scope> {
  const value = (await cookies()).get(SCENARIO_COOKIE)?.value;
  return { scenarioId: value && /^[a-z0-9-]{8,40}$/.test(value) ? value : null };
}
