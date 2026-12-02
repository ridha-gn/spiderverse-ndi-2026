"use client";

// Lock 1, « Le portail oublié »: a pretend browser window showing a pretend
// website. Its pages come from the server one at a time (/api/cyber-escape/intranet):
// what the player has not opened is not in their browser.

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/Icon";
import { clientLogger } from "@/lib/logger/client";
import { VERDICT_TEXT, checkAnswer, type Verdict } from "../_lib/check";
import { PORTAL_HOST, type PortalPage } from "../_lib/mission";

async function fetchPage(path: string): Promise<PortalPage> {
  const response = await fetch(`/api/cyber-escape/intranet?path=${encodeURIComponent(path)}`);
  if (!response.ok) throw new Error(`réponse ${response.status} du serveur`);
  return (await response.json()) as PortalPage;
}

const tool = "inline-flex min-h-11 items-center rounded-lg border border-thread bg-night px-3 text-sm font-semibold text-white hover:bg-thread disabled:opacity-40";
const link = "inline-flex min-h-11 items-center font-mono text-primary-700 underline underline-offset-4 hover:text-primary";

export function Portail({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  const [page, setPage] = useState<PortalPage | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [address, setAddress] = useState("/");
  /** The addresses visited before this one, for « Précédent ». */
  const [trail, setTrail] = useState<string[]>([]);
  const [source, setSource] = useState(false);

  /** Asks the server for a page, then shows it (or says the portal does not answer). */
  function load(path: string) {
    fetchPage(path).then(
      (next) => {
        setPage(next);
        setAddress(next.path);
        setFailed(false);
        setLoading(false);
      },
      (error: unknown) => {
        clientLogger.exception("Cyber Escape · Portail", error, { path });
        setFailed(true);
        setLoading(false);
      },
    );
  }

  // The portal's first page, once, when the lock is shown.
  useEffect(() => {
    let shown = true;
    fetchPage("/").then(
      (home) => {
        if (!shown) return;
        setPage(home);
        setLoading(false);
      },
      (error: unknown) => {
        if (!shown) return;
        clientLogger.exception("Cyber Escape · Portail", error, { path: "/" });
        setFailed(true);
        setLoading(false);
      },
    );
    return () => {
      shown = false;
    };
  }, []);

  function go(path: string) {
    if (page) setTrail([...trail, page.path]);
    setSource(false);
    setLoading(true);
    load(path);
  }

  function back() {
    const previous = trail[trail.length - 1];
    if (previous === undefined) return;
    setTrail(trail.slice(0, -1));
    setSource(false);
    setLoading(true);
    load(previous);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-thread bg-night-deep">
      <div className="flex flex-wrap items-center gap-2 border-b border-thread bg-raised p-2">
        <button type="button" onClick={back} disabled={trail.length === 0 || loading} className={tool} data-track="Cyber : portail, précédent">
          <span aria-hidden="true" className="mr-1">
            ←
          </span>
          Précédent
        </button>
        <form
          className="flex min-w-0 flex-1 basis-64 items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            go(address);
          }}
        >
          <label htmlFor="portail-adresse" className="sr-only">
            Adresse sur {PORTAL_HOST}
          </label>
          <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-lg border border-thread bg-night px-3 font-mono text-sm focus-within:border-glow focus-within:ring-2 focus-within:ring-glow">
            <span aria-hidden="true" className="hidden shrink-0 text-mist md:inline">
              {PORTAL_HOST}
            </span>
            <input
              id="portail-adresse"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              className="min-w-0 flex-1 self-stretch bg-transparent py-2 text-white outline-none"
            />
          </div>
          <button type="submit" disabled={loading} className={tool} data-track="Cyber : portail, aller">
            Aller
          </button>
        </form>
        <button type="button" aria-pressed={source} onClick={() => setSource(!source)} className={`${tool} ${source ? "!border-mint !text-mint" : ""}`} data-track="Cyber : portail, code source">
          Code source
        </button>
      </div>

      <div aria-live="polite" aria-busy={loading} className="min-h-80 bg-white text-ink">
        {failed ? (
          <div className="p-5">
            <p className="font-semibold">Le portail ne répond pas.</p>
            <p className="mt-1 text-ink-muted">Vérifiez votre connexion, puis réessayez.</p>
            <button type="button" onClick={() => go(address)} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-white hover:bg-primary-700">
              Réessayer
            </button>
          </div>
        ) : !page ? (
          <p className="p-5 text-ink-muted">Ouverture du portail…</p>
        ) : source ? (
          <Source page={page} />
        ) : page.kind === "login" ? (
          <Login solved={solved} onSolved={onSolved} />
        ) : page.kind === "text" ? (
          <pre className="whitespace-pre-wrap break-words p-5 font-mono text-sm leading-relaxed">{page.body}</pre>
        ) : page.kind === "index" ? (
          <div className="p-5">
            <h3 className="font-mono text-lg font-bold">{page.title}</h3>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {page.entries.map((entry) => (
                <li key={entry.path} className="flex items-center justify-between gap-3">
                  <button type="button" onClick={() => go(entry.path)} className={link}>
                    {entry.name}
                  </button>
                  <span className="shrink-0 font-mono text-sm text-ink-muted">{entry.size}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="p-5">
            <p className="font-display text-5xl font-extrabold text-ink-muted">{page.status}</p>
            <p className="mt-2 font-semibold">{page.status === 403 ? "Accès refusé" : "Page introuvable"}</p>
            <p className="mt-1 text-ink-muted">{page.body}</p>
            <button type="button" onClick={() => go("/")} className={`${link} mt-2`}>
              Revenir à l’accueil du portail
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** What « Code source » shows: the page as the server sent it, not as the browser draws it. */
function Source({ page }: { page: PortalPage }) {
  const text = page.kind === "login" ? page.source : page.kind === "text" ? page.body : null;
  return (
    <div className="min-h-80 bg-night-deep p-4">
      <p className="text-xs font-bold uppercase tracking-widest text-mist">Code source de {page.path}</p>
      {text ? (
        // Lines wrap: on a phone the clue must not hide past the right edge.
        <pre className="mt-3 whitespace-pre-wrap break-words font-mono text-sm leading-relaxed text-mint">{text}</pre>
      ) : (
        <p className="mt-3 text-lavender">Le code de cette page ne contient rien de plus que ce qu’elle affiche.</p>
      )}
    </div>
  );
}

function Login({ solved, onSolved }: { solved: boolean; onSolved: () => void }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!login.trim() || !password.trim()) {
      setMessage("Il faut un identifiant et un mot de passe.");
      return;
    }
    setChecking(true);
    setMessage(null);
    const verdict: Verdict = await checkAnswer("web", `${login}:${password}`);
    setChecking(false);
    if (verdict === "right") onSolved();
    else setMessage(verdict === "wrong" ? "Identifiant ou mot de passe incorrect. Vous pouvez réessayer autant de fois que vous voulez." : VERDICT_TEXT[verdict]);
  }

  const field = "mt-1 block min-h-11 w-full rounded-lg border-2 border-line bg-white px-3 font-mono text-ink focus:border-primary focus:outline-none";
  return (
    <div className="mx-auto max-w-sm p-5">
      <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">Archives du musée · accès réservé</p>
      <h3 className="mt-1 font-display text-2xl font-extrabold">Portail de maintenance</h3>
      {solved ? (
        <p role="status" className="mt-4 rounded-xl bg-success-50 p-4 font-semibold text-success-700">
          <Icon name="valide" className="mr-2" />
          Accès accordé. Bienvenue, stagiaire.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <label className="block text-sm font-semibold">
            Identifiant
            <input value={login} onChange={(event) => setLogin(event.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} className={field} />
          </label>
          {/* A plain text field on purpose: nothing here is a real password, and a browser should not offer to remember it. */}
          <label className="block text-sm font-semibold">
            Mot de passe
            <input value={password} onChange={(event) => setPassword(event.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} className={field} />
          </label>
          <button type="submit" disabled={checking} className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-ink px-4 font-semibold text-white hover:bg-ink/85 disabled:opacity-60" data-track="Cyber : portail, entrer">
            {checking ? "Vérification…" : "Entrer"}
          </button>
          <p role="status" className="min-h-6 text-sm font-semibold text-danger-700">
            {message}
          </p>
        </form>
      )}
    </div>
  );
}
