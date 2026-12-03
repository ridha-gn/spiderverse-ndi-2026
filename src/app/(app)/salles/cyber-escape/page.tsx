import type { Metadata } from "next";
import { EscapeRoom } from "@/app/cyber-escape/_components/EscapeRoom";
import { CHALLENGE, MISSION } from "@/app/cyber-escape/_lib/game";
import { allSouvenirs } from "@/content/museum";

export const metadata: Metadata = {
  title: `${CHALLENGE} · ${MISSION}`,
  description: "La salle de sécurité du musée, en 3D\u00a0: trois défis de cybersécurité pour arrêter L’Effaceur et sauver le onzième souvenir.",
};

/** The museum's eleventh room: the security room of the Cyber Escape Challenge (src/app/cyber-escape). */
export default function CyberEscapeRoomPage() {
  return (
    <main id="contenu" data-component="Musée · Cyber Escape" className="flex-1 bg-[#05080d] text-white">
      <EscapeRoom museum={allSouvenirs().length} />
    </main>
  );
}
