import { ROBOTS } from "@/app/cyber-escape/_lib/server/web";
import { withLogging } from "@/lib/logger";
import { plain } from "../_lib";

export const dynamic = "force-dynamic";

/** Cyber Escape, Web Security: the portal's robots.txt, which « hides » two folders by naming them. */
export const GET = withLogging("Cyber Escape · Portail", () => plain(ROBOTS));
