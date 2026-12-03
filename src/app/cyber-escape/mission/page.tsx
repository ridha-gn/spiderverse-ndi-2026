import type { Metadata } from "next";
import { allSouvenirs } from "@/content/museum";
import { displayFont } from "@/lib/fonts";
import { Mission } from "../_components/Mission";
import { CHALLENGE, MISSION } from "../_lib/mission";

export const metadata: Metadata = {
  title: `${MISSION} · ${CHALLENGE}`,
  description: "Six verrous à ouvrir pour sauver les Archives du musée : un jeu d’évasion sur la cybersécurité, où tout est simulé.",
};

export default function MissionPage() {
  return (
    <main id="contenu" className={`theme-toile ${displayFont.variable} min-h-dvh bg-night text-white`}>
      {/* The ending brings back the museum's souvenirs du futur: counted here, on the server, so the content stays out of the page's code. */}
      <Mission souvenirs={allSouvenirs().length} />
    </main>
  );
}
