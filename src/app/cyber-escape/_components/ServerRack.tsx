"use client";

// Network Security, on the 19" server rack: a patch panel, the core switch and its blinking ports, the
// servers, the UPS, and the firewall fw-zt-01. Its web console lists the night's connections; the player
// finds The Eraser's (the address from its log), adds a DENY rule, and reads the logs, where the
// shutdown code appears. Every rule is judged on the server; blocking a museum service costs meter.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { HOSTS, PUBLIC_IP, type EquipmentState, type EscapeView } from "../_lib/game";
import { send, type Reply } from "../_lib/client";
import { play } from "../_lib/sound";
import { clientLogger } from "@/lib/logger/client";
import { EquipmentShell, button, field, primaryButton } from "./EquipmentShell";
import styles from "./escape.module.css";

const NB = " ";

type Connection = {
  id: string;
  proto: string;
  direction: string;
  source: string;
  sourceHost: string;
  destination: string;
  destinationHost: string;
  port: number;
  service: string;
  state: string;
  sent: string;
  received: string;
  since: string;
};
type Rule = { id: string; action: string; from: string; to: string; port: string; note: string; builtIn: boolean };
type Console = { connections: Connection[]; rules: Rule[]; logs: string[] };
type Tab = "connexions" | "regles" | "journaux";

const UNITS: { label: string; host: string; kind: "patch" | "switch" | "firewall" | "server" | "ups"; leds: number }[] = [
  { label: "Panneau de brassage", host: "PP-A 1-24", kind: "patch", leds: 0 },
  { label: "Commutateur de cœur", host: `${HOSTS.switch.name} · ${HOSTS.switch.ip}`, kind: "switch", leds: 24 },
  { label: "Passerelle Zero Trust", host: `${HOSTS.firewall.name} · ${HOSTS.firewall.ip}`, kind: "firewall", leds: 4 },
  { label: "Serveur des souvenirs", host: `${HOSTS.memoire.name} · ${HOSTS.memoire.ip}`, kind: "server", leds: 2 },
  { label: "Serveur de sauvegarde", host: `${HOSTS.backup.name} · ${HOSTS.backup.ip}`, kind: "server", leds: 2 },
  { label: "Onduleur", host: `${HOSTS.ups.name} · charge 41${NB}%`, kind: "ups", leds: 3 },
];

export function ServerRack({ view, state, onClose }: { view: EscapeView; state: EquipmentState; onClose: () => void }) {
  const [open, setOpen] = useState(view.stage.network);
  return (
    <EquipmentShell title="Baie serveurs et pare-feu" host="baie B2 · salle de sécurité" state={state} challenge="network" view={view} onClose={onClose}>
      <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
        <Rack firewallSolved={view.stage.network} alarm={!view.stage.network} onFirewall={() => setOpen(true)} active={open} />
        {open ? (
          <FirewallConsole view={view} />
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-dashed border-[#1c3a44] p-6 text-center text-[#9cc4bc]">
            <p>
              Le pare-feu <strong className="text-[#e6fffb]">{HOSTS.firewall.name}</strong> clignote en orange. Ouvrez sa console d’administration depuis la baie.
            </p>
          </div>
        )}
      </div>
    </EquipmentShell>
  );
}

function Rack({ firewallSolved, alarm, onFirewall, active }: { firewallSolved: boolean; alarm: boolean; onFirewall: () => void; active: boolean }) {
  return (
    <div className="rounded-xl border-4 border-[#262c35] bg-[#0d1117] p-2 shadow-[0_20px_60px_#000]" aria-label="Baie 19 pouces">
      <div className="flex justify-between px-1 pb-1 text-[10px] text-[#6b7a8c]">
        <span>B2</span>
        <span>42U</span>
      </div>
      <ul className="space-y-1.5">
        {UNITS.map((unit) => {
          const body = (
            <>
              <span className="flex items-center gap-1" aria-hidden="true">
                {unit.kind === "patch" &&
                  Array.from({ length: 12 }, (_, i) => <span key={i} className="h-2.5 w-2.5 rounded-sm bg-[#1d242e] ring-1 ring-[#3a4352]" />)}
                {unit.kind !== "patch" &&
                  Array.from({ length: unit.kind === "switch" ? 12 : unit.leds }, (_, i) => (
                    <span
                      key={i}
                      className={`${styles.led} ${unit.kind === "switch" && i % 3 !== 1 ? styles.port : ""} ${
                        unit.kind === "firewall" ? (firewallSolved ? "text-[#3ee08f]" : `text-[#fbbf24] ${styles.blink}`) : unit.host.startsWith(HOSTS.memoire.name) && alarm ? "text-[#ff6b5e]" : "text-[#3ee08f]"
                      }`}
                      style={{ width: "0.45rem", height: "0.45rem", animationDelay: `${(i * 137) % 900}ms` }}
                    />
                  ))}
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-xs font-bold text-[#e6fffb]">{unit.label}</span>
                <span className="block truncate text-[10px] text-[#9cc4bc]">{unit.host}</span>
              </span>
            </>
          );
          return (
            <li key={unit.label}>
              {unit.kind === "firewall" ? (
                <button
                  type="button"
                  onClick={onFirewall}
                  aria-pressed={active}
                  className="flex w-full items-center gap-3 rounded-md border-2 border-[#2dd4bf] bg-[#132030] px-2 py-2 hover:bg-[#1a2c40]"
                >
                  {body}
                  <span className="ml-auto text-xs font-bold text-[#2dd4bf]">Console ›</span>
                </button>
              ) : (
                <div className="flex items-center gap-3 rounded-md border border-[#262c35] bg-[#151b23] px-2 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FirewallConsole({ view }: { view: EscapeView }) {
  const [data, setData] = useState<Console | null>(null);
  const [tab, setTab] = useState<Tab>(view.stage.network ? "journaux" : "connexions");
  const [ip, setIp] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/cyber-escape/firewall", { cache: "no-store" });
      const body = (await response.json()) as Console & { error?: string };
      if (!response.ok) setError(body.error ?? "Console indisponible.");
      else setData(body);
    } catch (cause) {
      clientLogger.exception("Cyber Escape · Pare-feu", cause);
      setError("La console du pare-feu ne répond pas.");
    }
  }, []);

  useEffect(() => {
    // The console's first reading, from the server, when it opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function blockIp(address: string) {
    const reply: Reply<Partial<Console>> = await send<Partial<Console>>("firewall", { ip: address });
    if (reply.connections && reply.rules && reply.logs) setData({ connections: reply.connections, rules: reply.rules, logs: reply.logs });
    if (reply.ok) {
      play("success");
      setMessage({ ok: true, text: `Règle ajoutée\u00a0: ${address} est bloquée. Le canal de L’Effaceur est coupé. Lisez les journaux.` });
      setTab("journaux");
    } else {
      play("error");
      setMessage({ ok: false, text: reply.message ?? reply.error ?? "Règle refusée." });
    }
  }

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (ip.trim()) void blockIp(ip.trim());
  };

  if (error) return <p role="alert" className="rounded-xl bg-[#3a0f0c] p-4 font-bold text-[#ff8a80]">{error}</p>;
  if (!data) return <p className="p-4 text-[#9cc4bc]">Connexion à la console de {HOSTS.firewall.name}…</p>;

  const blocked = new Set(data.rules.filter((r) => !r.builtIn).map((r) => r.from));

  return (
    <div className="overflow-hidden rounded-xl border border-[#2a3a4a] bg-[#0e1621]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#132030] px-3 py-2">
        <p className="text-sm font-bold">
          https://{HOSTS.firewall.ip} — <span className="text-[#2dd4bf]">{HOSTS.firewall.name}</span> · Passerelle Zero Trust
        </p>
        <p className="text-xs text-[#9cc4bc]">Politique{NB}: refuser par défaut, vérifier explicitement</p>
      </div>
      <div role="tablist" aria-label="Console du pare-feu" className="flex gap-1 border-b border-[#2a3a4a] px-2 pt-2">
        {(
          [
            ["connexions", "Connexions"],
            ["regles", "Règles"],
            ["journaux", "Journaux"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-11 rounded-t-md px-4 text-sm font-bold ${tab === id ? "bg-[#0e1621] text-[#2dd4bf] ring-1 ring-[#2a3a4a]" : "text-[#9cc4bc] hover:text-white"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="p-3">
        {message && (
          <p role="status" className={`mb-3 rounded-lg p-3 text-sm font-bold ${message.ok ? "bg-[#06251a] text-[#3ee08f]" : "bg-[#3a0f0c] text-[#ff8a80]"}`}>
            {message.text}
          </p>
        )}
        {tab === "connexions" && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-xs">
              <caption className="pb-2 text-left text-sm text-[#9cc4bc]">
                Connexions vues par {HOSTS.firewall.name} à 02{NB}h{NB}14 (adresse publique du musée{NB}: {PUBLIC_IP})
              </caption>
              <thead className="text-[#9cc4bc]">
                <tr>
                  <th className="p-1.5">Depuis</th>
                  <th className="p-1.5">Sens</th>
                  <th className="p-1.5">Source</th>
                  <th className="p-1.5">Destination</th>
                  <th className="p-1.5">Port</th>
                  <th className="p-1.5">État</th>
                  <th className="p-1.5">Envoyé / reçu</th>
                  <th className="p-1.5">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.connections.map((c) => {
                  const outside = c.direction === "sortante" ? c.destination : c.source;
                  return (
                    <tr key={c.id} className="border-t border-[#1c2a38]">
                      <td className="p-1.5">{c.since}</td>
                      <td className="p-1.5">{c.direction}</td>
                      <td className="p-1.5">
                        {c.source}
                        <span className="block text-[#9cc4bc]">{c.sourceHost}</span>
                      </td>
                      <td className="p-1.5">
                        {c.destination}
                        <span className="block text-[#9cc4bc]">{c.destinationHost}</span>
                      </td>
                      <td className="p-1.5">
                        {c.proto}/{c.port}
                        <span className="block text-[#9cc4bc]">{c.service}</span>
                      </td>
                      <td className={`p-1.5 ${c.state === "DROPPED" ? "text-[#ff8a80]" : ""}`}>{c.state}</td>
                      <td className="p-1.5">
                        {c.sent} / {c.received}
                      </td>
                      <td className="p-1.5">
                        <button
                          type="button"
                          className="min-h-11 rounded-md border border-[#ff6b5e]/60 px-2 font-bold text-[#ffb4ab] hover:bg-[#ff6b5e]/15 disabled:opacity-40"
                          disabled={blocked.has(outside) || view.stage.network}
                          onClick={() => void blockIp(outside)}
                        >
                          Bloquer {outside}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {tab === "regles" && (
          <>
            <ol className="space-y-1 text-sm">
              {data.rules.map((r) => (
                <li key={r.id} className="grid grid-cols-[3rem_4rem_1fr] gap-2 rounded-md bg-[#132030] p-2 sm:grid-cols-[3rem_4rem_10rem_10rem_6rem_1fr]">
                  <span className="text-[#9cc4bc]">{r.id}</span>
                  <span className={r.action === "DENY" ? "font-bold text-[#ff8a80]" : "font-bold text-[#3ee08f]"}>{r.action}</span>
                  <span>{r.from}</span>
                  <span className="hidden sm:block">→ {r.to}</span>
                  <span className="hidden sm:block">port {r.port}</span>
                  <span className="col-span-3 text-[#9cc4bc] sm:col-span-1">{r.note}</span>
                </li>
              ))}
            </ol>
            <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2">
              <label htmlFor="ip-bloquer" className="w-full text-sm font-bold">
                Nouvelle règle DENY (toutes directions)
              </label>
              <input id="ip-bloquer" value={ip} onChange={(e) => setIp(e.target.value.slice(0, 15))} placeholder="ex. 192.0.2.10" inputMode="decimal" className={`${field} max-w-56`} disabled={view.stage.network} />
              <button type="submit" className={primaryButton} disabled={view.stage.network || !ip.trim()}>
                Bloquer
              </button>
            </form>
          </>
        )}
        {tab === "journaux" && (
          <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap text-xs leading-6" aria-live="polite">
            {data.logs.map((line) => (
              <span key={line} className={`block ${line.includes("CODE") ? "rounded bg-[#06251a] px-1 text-sm font-bold text-[#3ee08f]" : line.includes(" WARN") || line.includes("ALERT") ? "text-[#fbbf24]" : ""}`}>
                {line}
              </span>
            ))}
          </pre>
        )}
      </div>
      <p className="border-t border-[#2a3a4a] px-3 py-2 text-xs text-[#9cc4bc]">
        «{NB}Ne jamais faire confiance, toujours vérifier{NB}» — un clin d’œil au Zero Trust cher à AMAN Technologies, qui porte ce défi.
      </p>
      {view.stage.network && (
        <p className="px-3 pb-3">
          <button type="button" className={button} onClick={() => void load()}>
            Rafraîchir les journaux
          </button>
        </p>
      )}
    </div>
  );
}
