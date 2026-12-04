import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { isAdmin } from "../_lib/auth";
import { displayFont } from "../_lib/fonts";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion — Logs", robots: { index: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin/logs");
  return (
    <main id="contenu" className={`theme-toile theme-logs ${displayFont.variable} flex min-h-dvh items-center justify-center bg-night px-4 py-12 text-silk`}>
      <div className="w-full max-w-sm rounded-[12px] border border-thread p-6 sm:p-8">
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
    </main>
  );
}
