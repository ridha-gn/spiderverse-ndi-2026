import type { Metadata } from "next";
import { allSouvenirs } from "@/content/museum";
import { displayFont } from "@/lib/fonts";
import { EscapeRoom } from "../_components/EscapeRoom";
import { CHALLENGE, MISSION } from "../_lib/game";

export const metadata: Metadata = {
  title: `${MISSION} · ${CHALLENGE}`,
  description: "Enfermé·e dans la salle de sécurité du musée, trouvez le code d’arrêt de L’Effaceur\u00a0: trois défis de cybersécurité, tout est simulé.",
};

/** The mission on the challenge's own subdomain (cyber-escape.…/mission): the same room as /salles/cyber-escape. */
export default function MissionPage() {
  return (
    <main id="contenu" className={`${displayFont.variable} min-h-dvh bg-[#05080d] text-white`}>
      {/* The victory counts the museum's souvenirs du futur: counted here, on the server. */}
      <EscapeRoom museum={allSouvenirs().length} />
    </main>
  );
}
