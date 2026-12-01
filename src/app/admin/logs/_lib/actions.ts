"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { allow } from "@/lib/logger/rate-limit";
import { checkCredentials, endSession, isLoginConfigured, startSession } from "./auth";
import { SCENARIO_COOKIE } from "./scope";

export type LoginState = { error: string | null };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isLoginConfigured()) {
    return { error: "La connexion n’est pas encore configurée (ADMIN_PASSWORD manquant)." };
  }
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnu";
  if (!allow(`login:${ip}`, 10, 60_000)) {
    return { error: "Trop de tentatives. Patientez une minute avant de réessayer." };
  }
  const username = String(formData.get("username") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!checkCredentials(username, password)) {
    return { error: "Identifiant ou mot de passe incorrect." };
  }
  await startSession();
  redirect("/admin/logs");
}

export async function logout(): Promise<void> {
  await endSession();
  (await cookies()).delete(SCENARIO_COOKIE);
  redirect("/admin/logs/connexion");
}

/** Leaves scenario mode: the dashboard shows the real logs again. */
export async function leaveScenario(): Promise<void> {
  (await cookies()).delete(SCENARIO_COOKIE);
  redirect("/admin/logs");
}
