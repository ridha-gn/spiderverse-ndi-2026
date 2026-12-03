"use client";

import { useRouter } from "next/navigation";

/** « Faites vos jeux »: a room drawn at random, like the roulette ball (the casino's random mode). */
export function RandomRoom({ rooms }: { rooms: { slug: string; name: string }[] }) {
  const router = useRouter();
  return (
    <button
      type="button"
      data-track="404 : salle au hasard"
      onClick={() => router.push(`/salles/${rooms[Math.floor(Math.random() * rooms.length)].slug}`)}
      className="inline-flex min-h-11 items-center rounded-xl border-2 border-lavender px-5 font-semibold text-white hover:bg-raised"
    >
      Une salle au hasard
    </button>
  );
}
