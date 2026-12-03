import { homePage } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { html } from "./_lib";

export const dynamic = "force-dynamic";

/** Cyber Escape, Web Security: the home page of the Archives' internal portal (a comment in its source points to robots.txt). */
export const GET = withLogging("Cyber Escape · Portail", () => html(homePage()));
