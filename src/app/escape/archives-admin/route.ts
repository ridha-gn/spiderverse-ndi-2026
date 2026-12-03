import { loginPage } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { html } from "../_lib";

export const dynamic = "force-dynamic";

/** Cyber Escape, Web Security: the login form of the portal's administration. */
export const GET = withLogging("Cyber Escape · Portail", () => html(loginPage()));
