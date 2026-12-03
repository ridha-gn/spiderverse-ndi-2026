"use client";

// The workstation's web browser. It really loads the portal's pages (the routes under /escape) and shows
// them two ways: as a page, or as its source (« Code source », Ctrl+U), where the comments are. Pages are
// drawn by this component from a short list of allowed HTML elements, read with DOMParser: no page script
// runs, no HTML is injected as such, and only the portal's addresses can be opened (Zero Trust).

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { clientLogger } from "@/lib/logger/client";
import { DOMAIN } from "../_lib/game";
import { play } from "../_lib/sound";
import { button } from "./EquipmentShell";

const NB = " ";
export const PORTAL_HOME = "/escape";

type Loaded = { path: string; status: number; type: string; text: string };

/** What the player typed, as a path of the portal, or null when it is outside (blocked by policy). */
export function portalPath(typed: string): string | null {
  let value = typed.trim();
  value = value.replace(/^[a-z]+:\/\//i, "");
  if (value.toLowerCase().startsWith(DOMAIN)) value = value.slice(DOMAIN.length);
  if (typeof window !== "undefined" && value.toLowerCase().startsWith(window.location.host.toLowerCase())) value = value.slice(window.location.host.length);
  if (!value.startsWith("/")) value = `/${value}`;
  value = value.split("#")[0];
  if (!/^\/escape(\/|$|\?)/.test(value)) return null;
  if (value.length > 200 || /[^\w\-./?=&%]/.test(value)) return null;
  return value;
}

const shown = (path: string) => `http://${DOMAIN}${path}`;

export function FakeBrowser({ onPage }: { onPage?: (path: string) => void }) {
  const [address, setAddress] = useState(shown(PORTAL_HOME));
  const [page, setPage] = useState<Loaded | null>(null);
  const [source, setSource] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = useRef<string[]>([]);
  // Kept in a ref: a new callback (the stage changed) must not reload the first page.
  const pageListener = useRef(onPage);
  useEffect(() => {
    pageListener.current = onPage;
  }, [onPage]);

  const load = useCallback(
    async (path: string, init?: RequestInit, remember = true) => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(path, { ...init, credentials: "same-origin", redirect: "follow", cache: "no-store" });
        const text = await response.text();
        const finalPath = new URL(response.url, window.location.href).pathname;
        const loaded = { path: finalPath, status: response.status, type: response.headers.get("content-type") ?? "", text: text.slice(0, 40_000) };
        setPage(loaded);
        setAddress(shown(finalPath));
        if (remember) history.current.push(finalPath);
        pageListener.current?.(finalPath);
      } catch (cause) {
        clientLogger.exception("Cyber Escape · Navigateur", cause, { path });
        setError("Le portail ne répond pas. Vérifiez la connexion, puis réessayez.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    // The first page, once, when the browser opens: an outside system (the network) joins the component's state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(PORTAL_HOME);
  }, [load]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "u") {
        event.preventDefault();
        setSource((s) => !s);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (event: FormEvent) => {
    event.preventDefault();
    const path = portalPath(address);
    if (!path) {
      play("error");
      setError(`Accès refusé par la politique Zero Trust de ce poste${NB}: il ne peut joindre que le portail des Archives (${DOMAIN}/escape…).`);
      return;
    }
    void load(path);
  };

  const back = () => {
    if (history.current.length < 2) return;
    history.current.pop();
    void load(history.current[history.current.length - 1], undefined, false);
  };

  const submit = (action: string, method: string, data: URLSearchParams) => {
    const path = portalPath(action);
    if (!path) return;
    if (method === "post") {
      void load(path, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data.toString() });
    } else {
      void load(`${path}?${data.toString()}`);
    }
  };

  const html = page?.type.includes("text/html");

  return (
    <div className="overflow-hidden rounded-xl border border-[#3a4660] bg-[#1b2130] shadow-2xl">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#3a4660] bg-[#252c3d] p-2">
        <button type="button" onClick={back} className="min-h-11 min-w-11 rounded-md px-2 text-lg text-white hover:bg-white/10" aria-label="Page précédente">
          ←
        </button>
        <button
          type="button"
          onClick={() => page && void load(page.path, undefined, false)}
          className="min-h-11 min-w-11 rounded-md px-2 text-lg text-white hover:bg-white/10"
          aria-label="Recharger la page"
        >
          ⟳
        </button>
        <form onSubmit={go} className="flex min-w-0 flex-1 items-center gap-2">
          <label htmlFor="barre-adresse" className="sr-only">
            Adresse de la page
          </label>
          <input
            id="barre-adresse"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            className="min-h-11 min-w-0 flex-1 rounded-full border border-[#3a4660] bg-[#11151f] px-4 font-mono text-sm text-white"
          />
          <button type="submit" className="min-h-11 rounded-md px-3 text-sm font-bold text-white hover:bg-white/10">
            Aller
          </button>
        </form>
        <button type="button" onClick={() => setSource((s) => !s)} aria-pressed={source} className={`${button} text-sm`}>
          {source ? "Voir la page" : "Code source"} <kbd className="hidden text-xs opacity-70 sm:inline">Ctrl+U</kbd>
        </button>
      </div>

      <div className="min-h-[18rem] bg-white text-[#14172b]" aria-live="polite" aria-busy={loading}>
        {error && (
          <p role="alert" className="m-3 rounded-lg bg-[#fef1f0] p-3 font-sans font-semibold text-[#b42318]">
            {error}
          </p>
        )}
        {loading && !page && <p className="p-6 font-sans">Chargement…</p>}
        {page && (source ? <Source text={page.text} /> : html ? <Rendered page={page} onLink={(href) => void load(href)} onSubmit={submit} /> : <pre className="whitespace-pre-wrap p-4 font-mono text-sm">{page.text}</pre>)}
      </div>
      <p className="flex flex-wrap justify-between gap-2 bg-[#252c3d] px-3 py-1 text-xs text-[#c9d1e6]">
        <span>
          HTTP {page?.status ?? "…"} · {page?.type.split(";")[0] || "…"} · {page ? `${(new Blob([page.text]).size / 1024).toFixed(1).replace(".", ",")}${NB}Ko` : ""}
        </span>
        <a href={page?.path ?? PORTAL_HOME} target="_blank" rel="noopener" className="underline underline-offset-2">
          Ouvrir cette page dans un vrai onglet ↗
        </a>
      </p>
    </div>
  );
}

/** The page's source, line by line, comments in green (that is where the first clue hides). */
function Source({ text }: { text: string }) {
  const lines = text.split("\n");
  // Which lines are inside an HTML comment, worked out before rendering.
  const inComment: boolean[] = [];
  let open = false;
  for (const line of lines) {
    const starts = line.includes("<!--");
    inComment.push(open || starts);
    if (starts) open = !line.includes("-->");
    else if (open && line.includes("-->")) open = false;
  }
  return (
    <pre className="max-h-[60vh] overflow-auto bg-[#0f1420] p-3 font-mono text-[13px] leading-6 text-[#d6deeb]" aria-label="Code source de la page">
      {lines.map((line, i) => {
        const comment = inComment[i];
        return (
          <div key={i} className="flex">
            <span aria-hidden="true" className="w-10 shrink-0 select-none pr-3 text-right text-[#5c6a85]">
              {i + 1}
            </span>
            <span className={comment ? "text-[#7ee787]" : ""}>{line || " "}</span>
          </div>
        );
      })}
    </pre>
  );
}

const ALLOWED = new Set(["h1", "h2", "h3", "p", "ul", "ol", "li", "a", "strong", "em", "table", "tbody", "thead", "tr", "th", "td", "pre", "hr", "br", "form", "label", "input", "button", "div", "main", "header", "footer", "section", "span", "code"]);
const TABLE_PARTS = new Set(["table", "tbody", "thead", "tr"]);

const CLASSES: Record<string, string> = {
  h1: "font-sans text-2xl font-extrabold",
  h2: "mt-1 font-sans text-xl font-bold",
  h3: "font-sans text-lg font-bold",
  p: "my-2 font-sans",
  ul: "my-2 list-disc pl-6 font-sans",
  ol: "my-2 list-decimal pl-6 font-sans",
  a: "font-semibold text-[#4338ca] underline underline-offset-2",
  table: "my-2 w-full border-collapse font-sans text-sm",
  th: "border-b border-[#dde1ea] p-1.5 text-left",
  td: "border-b border-[#dde1ea] p-1.5",
  pre: "my-2 overflow-x-auto font-mono text-sm",
  hr: "my-3 border-[#dde1ea]",
  label: "mt-3 block font-sans font-semibold",
  input: "mt-1 min-h-11 w-full max-w-xs rounded-md border border-[#8a90a6] px-3 font-sans",
  button: "mt-3 min-h-11 rounded-md bg-[#4f46e5] px-4 font-sans font-bold text-white",
  header: "-mx-4 -mt-4 mb-4 bg-[#14172b] px-4 py-4 text-white",
  footer: "mt-6 font-sans text-xs text-[#4b5068]",
};

function Rendered({ page, onLink, onSubmit }: { page: Loaded; onLink: (href: string) => void; onSubmit: (action: string, method: string, data: URLSearchParams) => void }) {
  const doc = new DOMParser().parseFromString(page.text, "text/html");
  let key = 0;

  const draw = (node: Node): ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (!ALLOWED.has(tag)) return null;
    // Tables only take element children: the source's line breaks between rows are dropped.
    const nodes = Array.from(el.childNodes).filter((child) => !(TABLE_PARTS.has(tag) && child.nodeType === Node.TEXT_NODE && !child.textContent?.trim()));
    const children = nodes.map(draw);
    const k = key++;
    const tone = el.classList.contains("error") ? " text-[#b42318] font-bold" : el.classList.contains("warn") ? " text-[#b54708] font-bold" : el.classList.contains("card") ? " my-3 rounded-xl bg-white p-4 shadow ring-1 ring-[#dde1ea]" : "";
    const className = `${CLASSES[tag] ?? ""}${tone}`;
    switch (tag) {
      case "a": {
        const href = el.getAttribute("href") ?? "";
        return (
          <a
            key={k}
            href={href}
            className={className}
            onClick={(e) => {
              e.preventDefault();
              const path = portalPath(new URL(href, `http://x${page.path}`).pathname);
              if (path) onLink(path);
            }}
          >
            {children}
          </a>
        );
      }
      case "form":
        return (
          <form
            key={k}
            className={className}
            onSubmit={(e) => {
              e.preventDefault();
              play("key");
              const data = new URLSearchParams();
              new FormData(e.currentTarget).forEach((value, name) => data.append(name, String(value)));
              onSubmit(el.getAttribute("action") ?? page.path, (el.getAttribute("method") ?? "get").toLowerCase(), data);
            }}
          >
            {children}
          </form>
        );
      case "input": {
        const type = el.getAttribute("type") ?? "text";
        return (
          <input
            key={k}
            id={el.getAttribute("id") ?? undefined}
            name={el.getAttribute("name") ?? undefined}
            type={type === "password" ? "password" : "text"}
            defaultValue={el.getAttribute("value") ?? ""}
            autoComplete={el.getAttribute("autocomplete") ?? "off"}
            className={className}
          />
        );
      }
      case "label":
        return (
          <label key={k} htmlFor={el.getAttribute("for") ?? undefined} className={className}>
            {children}
          </label>
        );
      case "button":
        return (
          <button key={k} type="submit" className={className}>
            {children}
          </button>
        );
      case "br":
        return <br key={k} />;
      case "hr":
        return <hr key={k} className={className} />;
      default: {
        const Tag = tag as "div";
        return (
          <Tag key={k} className={className || undefined}>
            {children}
          </Tag>
        );
      }
    }
  };

  return (
    <div className="p-4">
      <p className="sr-only">Page affichée&nbsp;: {doc.title}</p>
      {Array.from(doc.body.childNodes).map(draw)}
    </div>
  );
}
