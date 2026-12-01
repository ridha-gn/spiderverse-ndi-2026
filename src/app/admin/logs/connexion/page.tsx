import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { isAdmin } from "../_lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion — Logs", robots: { index: false } };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin/logs");
  return (
    <main id="contenu" className="flex min-h-dvh items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-sm rounded-[var(--radius-card)] border border-line bg-white p-6 shadow-sm sm:p-8">
        <Logo size={40} className="mb-4" />
        <p className="text-sm font-semibold uppercase tracking-wider text-primary-700">
          <span aria-hidden="true">☕ </span>Défi logs
        </p>
        <h1 className="mt-1 text-2xl font-bold">Accès administrateur</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Accès de démonstration pour le jury&nbsp;: identifiant <strong>jury</strong>, mot de passe indiqué sur
          l’espace jury.
        </p>
        <LoginForm />
      </div>
    </main>
  );
}
