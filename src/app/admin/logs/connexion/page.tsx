import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { isAdmin } from "../_lib/auth";
import { displayFont } from "../_lib/fonts";
import { LoginForm } from "./LoginForm";
import { LoginWebScene } from "./LoginWebScene";

export const metadata: Metadata = { title: "Connexion — Logs", robots: { index: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin/logs");
  return (
    <main
      id="contenu"
      className={`theme-toile theme-logs ${displayFont.variable} grid min-h-dvh grid-rows-[auto_1fr] bg-night text-silk lg:grid-cols-[55fr_45fr] lg:grid-rows-1`}
    >
      {/* The 3D web: left half on wide screens, a band above the form on phones. Its box is sized here,
          so nothing moves when the scene arrives. */}
      <div className="relative h-60 overflow-hidden sm:h-80 lg:h-auto">
        <LoginWebScene />
      </div>
      <div className="flex items-start justify-center px-4 pb-12 pt-2 lg:items-center lg:py-12">
        <div className="w-full max-w-sm rounded-[12px] border border-thread bg-panel/60 p-6 backdrop-blur-sm sm:p-8">
          <Logo size={40} className="mb-4" />
          <p className="text-sm text-mist">
            <Icon name="cafe" className="mr-1.5 text-crema" />
            Un café, deux sucres, trois erreurs dans les logs
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-silk">Accès administrateur</h1>
          <p className="mt-2 text-sm text-mist">
            Accès de démonstration pour le jury&nbsp;: identifiant <strong className="text-silk">jury</strong>, mot de passe indiqué sur
            l’espace jury.
          </p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
