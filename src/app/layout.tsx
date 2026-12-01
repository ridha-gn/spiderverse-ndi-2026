import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Spiderverse — Nuit de l'Info 2026",
  description: "Page de test de déploiement",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: "2rem", color: "#14172B" }}>
        {children}
      </body>
    </html>
  );
}
