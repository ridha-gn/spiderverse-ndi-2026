"use client";

// « Conforme by design »: sharing without tracking. Each network is a plain link to its own sharing page:
// nothing from the network is loaded on our site (no script, no button image, no iframe), so nothing is
// sent to it until the visitor clicks, and the link carries no Referer (rel="noreferrer"). The phone's own
// share sheet (Web Share) and « Copier le lien » work without any network at all.

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SITE_URL } from "../_lib/legal";

const NB = " ";

/** The networks, by their public sharing addresses. Text labels only: no brand logos. */
export function shareLinks(url: string, text: string) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return [
    { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { name: "Bluesky", href: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}` },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "WhatsApp", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}` },
    { name: "E-mail", href: `mailto:?subject=${t}&body=${u}` },
  ];
}

const TEXT = "Le Musée qui s’efface — un musée des réussites de l’humanité, de 2006 à 2046";

export function ShareBar() {
  const path = usePathname() ?? "/";
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  const [native, setNative] = useState(false);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    // Known only in the browser: the server renders without the native button.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNative(typeof navigator.share === "function");
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Lien copié.");
    } catch {
      setCopied(`Copie impossible ici${NB}: le lien est ${url}`);
    }
  };

  const link = "inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-white";

  return (
    <section aria-labelledby="partager" className="w-full">
      <h2 id="partager" className="text-sm font-semibold text-ink">
        Partager cette page
      </h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {native && (
          <li>
            <button type="button" className={link} onClick={() => void navigator.share({ title: "Le Musée qui s’efface", text: TEXT, url }).catch(() => undefined)}>
              Partager…
            </button>
          </li>
        )}
        {shareLinks(url, TEXT).map((network) => (
          <li key={network.name}>
            <a href={network.href} target="_blank" rel="noopener noreferrer" className={link}>
              {network.name}
              <span className="sr-only"> (nouvel onglet)</span>
            </a>
          </li>
        ))}
        <li>
          <button type="button" className={link} onClick={() => void copy()}>
            Copier le lien
          </button>
        </li>
      </ul>
      <p role="status" className="mt-1 min-h-5 text-sm text-ink-muted">
        {copied}
      </p>
      <p className="text-xs text-ink-muted">
        Des liens simples{NB}: aucun réseau social n’est contacté avant votre clic.
      </p>
    </section>
  );
}
