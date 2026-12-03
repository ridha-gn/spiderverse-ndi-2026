// Server only. The firewall fw-zt-01, a « Zero Trust » gateway (deny by default, verify explicitly): the
// connections it sees, its rules, its logs. A simulation: the table is built from the game's key, and a
// « rule » is a flag in the player's session. The shutdown code appears in the logs only once the right
// connection is blocked, and only on the server's answer.

import { HOSTS, PUBLIC_IP } from "../game";
import type { Puzzle } from "./secrets";

export type Connection = {
  id: string;
  proto: "TCP" | "UDP";
  direction: "sortante" | "entrante";
  source: string;
  sourceHost: string;
  destination: string;
  destinationHost: string;
  port: number;
  service: string;
  state: "ESTABLISHED" | "SYN_SENT" | "TIME_WAIT" | "DROPPED";
  sent: string;
  received: string;
  since: string;
};

export type Rule = { id: string; action: "ALLOW" | "DENY"; from: string; to: string; port: string; note: string; builtIn: boolean };

/** The connections at 02:14 on the night, as the firewall sees them. Sorted by time, like the device. */
export function connections(p: Puzzle): Connection[] {
  return [
    { id: "c1", proto: "TCP", direction: "entrante", source: "192.0.2.77", sourceHost: "visiteur (Web)", destination: PUBLIC_IP, destinationHost: "portail public", port: 443, service: "https", state: "ESTABLISHED", sent: "18 Ko", received: "412 Ko", since: "02:11:47" },
    { id: "c2", proto: "UDP", direction: "sortante", source: HOSTS.soc.ip, sourceHost: HOSTS.soc.name, destination: "192.0.2.123", destinationHost: "ntp.example.net", port: 123, service: "ntp", state: "ESTABLISHED", sent: "1 Ko", received: "1 Ko", since: "02:12:00" },
    { id: "c3", proto: "TCP", direction: "sortante", source: HOSTS.backup.ip, sourceHost: HOSTS.backup.name, destination: "198.51.100.200", destinationHost: "sauvegarde externalisée", port: 22, service: "ssh (sauvegarde)", state: "ESTABLISHED", sent: "2,4 Go", received: "6 Mo", since: "01:00:02" },
    { id: "c4", proto: "TCP", direction: "entrante", source: p.scannerIp, sourceHost: "inconnu", destination: PUBLIC_IP, destinationHost: "portail public", port: 22, service: "ssh", state: "DROPPED", sent: "0 o", received: "240 o", since: "02:13:05" },
    { id: "c5", proto: "TCP", direction: "sortante", source: HOSTS.soc.ip, sourceHost: HOSTS.soc.name, destination: "198.51.100.80", destinationHost: "miroir de mises à jour", port: 443, service: "https", state: "TIME_WAIT", sent: "3 Ko", received: "88 Mo", since: "02:05:31" },
    { id: "c6", proto: "TCP", direction: "sortante", source: HOSTS.memoire.ip, sourceHost: HOSTS.memoire.name, destination: p.eraserIp, destinationHost: "inconnu", port: 8443, service: "https\u00a0?", state: "ESTABLISHED", sent: "1,7 Go", received: "2 Mo", since: "02:03:11" },
    { id: "c7", proto: "TCP", direction: "entrante", source: "192.0.2.15", sourceHost: "musée partenaire", destination: PUBLIC_IP, destinationHost: "portail public", port: 443, service: "https", state: "ESTABLISHED", sent: "4 Ko", received: "36 Ko", since: "02:13:58" },
    { id: "c8", proto: "TCP", direction: "sortante", source: HOSTS.memoire.ip, sourceHost: HOSTS.memoire.name, destination: "198.51.100.33", destinationHost: "inconnu", port: 443, service: "https", state: "SYN_SENT", sent: "0 o", received: "0 o", since: "02:14:02" },
  ];
}

/** Addresses the museum needs: blocking one is a mistake that costs meter. */
export function legitimate(p: Puzzle): string[] {
  return [PUBLIC_IP, "192.0.2.77", "192.0.2.123", "198.51.100.200", "198.51.100.80", "192.0.2.15", ...Object.values(HOSTS).map((h) => h.ip)].filter(
    (ip) => ip !== p.eraserIp && ip !== "—",
  );
}

export const BUILT_IN_RULES: Rule[] = [
  { id: "r1", action: "ALLOW", from: "any", to: `${PUBLIC_IP}`, port: "443", note: "Portail public du musée", builtIn: true },
  { id: "r2", action: "ALLOW", from: `${HOSTS.backup.ip}`, to: "198.51.100.200", port: "22", note: "Sauvegarde externalisée (vérifiée, signée)", builtIn: true },
  { id: "r3", action: "ALLOW", from: "10.20.46.0/24", to: "any", port: "123, 443", note: "Heure et mises à jour", builtIn: true },
  { id: "r4", action: "DENY", from: "any", to: "any", port: "any", note: "Zero Trust\u00a0: tout le reste est refusé par défaut… en théorie", builtIn: true },
];

/** The logs of the night. Once the right connection is blocked, the last lines hand over the shutdown code. */
export function logs(p: Puzzle, blocked: boolean): string[] {
  const line = (time: string, text: string) => `2046-12-03 ${time} ${HOSTS.firewall.name} ${text}`;
  const lines = [
    line("01:00:02", `ALLOW tcp ${HOSTS.backup.ip}:40122 -> 198.51.100.200:22 règle r2 (sauvegarde nocturne)`),
    line("01:52:07", `INFO  policy: exception temporaire r4b ajoutée par svc-effaceur (« maintenance »)`),
    line("02:05:31", `ALLOW tcp ${HOSTS.soc.ip}:50332 -> 198.51.100.80:443 règle r3`),
    line("02:13:05", `DROP  tcp ${p.scannerIp}:61021 -> ${PUBLIC_IP}:22 règle r4 (balayage de ports)`),
    line("02:14:00", `WARN  journalisation détaillée de l’exception r4b désactivée par svc-effaceur`),
  ];
  if (!blocked) return lines;
  return [
    ...lines,
    line("02:14:30", `INFO  règle u1 ajoutée par l’Archiviste\u00a0: DENY ${p.eraserIp} (toutes directions)`),
    line("02:14:30", `INFO  exception r4b révoquée\u00a0: ${HOSTS.memoire.name} -> ${p.eraserIp}:8443 (1,7 Go sortis en 11 min)`),
    line("02:14:31", `DENY  tcp ${HOSTS.memoire.ip}:51514 -> ${p.eraserIp}:8443 règle u1 (ajoutée par l’Archiviste)`),
    line("02:14:31", `INFO  canal de commande coupé : session ${p.sessionKey} terminée`),
    line("02:14:32", `ALERT effaceur: plus de contact avec le serveur de commande, passage en mode sans échec`),
    line("02:14:32", `ALERT effaceur: CODE D’ARRÊT D’URGENCE = ${p.shutdownCode} (à saisir à la porte de la salle de sécurité)`),
  ];
}

/** « 203.0.113.42 », strictly: four numbers from 0 to 255. */
export function isIpv4(value: string): boolean {
  const parts = value.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255 && String(Number(part)) === part);
}
