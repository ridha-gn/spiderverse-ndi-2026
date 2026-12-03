"use client";

// « Cyber Escape Challenge », the security room of the Archives, drawn: the player picks a lock by
// picking an object of the room (the PC, the drawer, the loose brick, the server rack, the laptop,
// the exit door). The picture is decoration (aria-hidden); the buttons laid over it are the real
// controls, with their names, so the room works with a keyboard and a screen reader as well.

import { Icon } from "@/components/ui/Icon";
import { LOCKS, type LockId, type Progress } from "../_lib/mission";
import { ROOM_NAME, ROOM_OBJECTS, ROOM_SIZE, doorOpen, objectState, oblivion, type ObjectState } from "../_lib/room";

const COLOUR: Record<ObjectState, string> = { shut: "#4b5168", next: "#a5b4fc", open: "#9fe1cb" };
const STATE_TEXT: Record<ObjectState, string> = { shut: "pas encore accessible", next: "à ouvrir", open: "ouvert" };

const pct = (value: number, of: number) => `${(value / of) * 100}%`;

type Props = {
  progress: Progress;
  /** The lock on show below the room, or null at the end of the mission. */
  active: LockId | null;
  onPick: (lock: LockId) => void;
};

export function Salle({ progress, active, onPick }: Props) {
  const state = (lock: LockId) => objectState(progress, lock);
  const level = oblivion(progress);
  const next = ROOM_OBJECTS.find((o) => state(o.lock) === "next");

  return (
    <nav aria-label={`${ROOM_NAME} : les six verrous de la salle`} className="mt-6">
      <div className="overflow-hidden rounded-2xl border-2 border-thread bg-night-deep">
        <div className="relative">
          <Picture state={state} open={doorOpen(progress)} />
          <ol>
            {ROOM_OBJECTS.map((object, index) => {
              const s = state(object.lock);
              const lock = LOCKS[index];
              const here = active === object.lock;
              return (
                <li key={object.lock}>
                  <button
                    type="button"
                    disabled={s === "shut"}
                    aria-current={here ? "step" : undefined}
                    aria-label={`Verrou ${index + 1}, ${lock.field} : ${object.name}, ${STATE_TEXT[s]}`}
                    title={s === "shut" ? `${object.name} : ouvrez d’abord les verrous précédents` : `${object.name} : ${object.action}`}
                    onClick={() => onPick(object.lock)}
                    data-track={`Cyber : salle, verrou ${index + 1}`}
                    style={{
                      left: pct(object.spot.x, ROOM_SIZE.w),
                      top: pct(object.spot.y, ROOM_SIZE.h),
                      width: pct(object.spot.w, ROOM_SIZE.w),
                      height: pct(object.spot.h, ROOM_SIZE.h),
                    }}
                    className={`group absolute rounded-lg border-2 transition-colors disabled:cursor-not-allowed ${
                      here ? "border-glow bg-glow/10" : "border-transparent hover:border-glow/70 hover:bg-glow/5"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute -left-1 -top-1 flex size-5 items-center justify-center rounded-full text-[0.65rem] font-bold sm:size-7 sm:text-sm ${
                        s === "open" ? "bg-mint text-night" : s === "next" ? "bg-glow text-night" : "bg-thread text-mist"
                      }`}
                    >
                      {s === "open" ? <Icon name="valide" /> : s === "shut" ? <Icon name="cadenas" /> : index + 1}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t-2 border-thread bg-panel px-4 py-3">
          <p className="font-display text-lg font-extrabold">
            {ROOM_NAME}
            <span className="block text-xs font-bold uppercase tracking-widest text-mist">La salle de sécurité des Archives</span>
          </p>
          <div className="min-w-48 flex-1">
            <p id="oubli-label" className="flex justify-between text-sm font-semibold text-lavender">
              Jauge de l’Oubli <span>{level}&nbsp;%</span>
            </p>
            <div
              role="meter"
              aria-labelledby="oubli-label"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={level}
              aria-valuetext={level === 0 ? "Plus aucun souvenir ne s’efface" : `${level} % de la mémoire du musée s’efface encore`}
              className="mt-1 h-2.5 overflow-hidden rounded-full bg-night"
            >
              <div className="h-full rounded-full bg-bug transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${level}%` }} />
            </div>
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm text-mist">
        {next ? (
          <>
            Touchez un objet de la salle pour l’examiner. Prochain objet&nbsp;: <strong className="text-white">{next.name}</strong> ({next.action.toLowerCase()}).
          </>
        ) : (
          <>Les six verrous sont ouverts&nbsp;: la porte de sortie est déverrouillée.</>
        )}
      </p>
    </nav>
  );
}

/** The room itself: back wall, floor, and each object in the colour of its state. */
function Picture({ state, open }: { state: (lock: LockId) => ObjectState; open: boolean }) {
  const c = (lock: LockId) => COLOUR[state(lock)];
  const dim = (lock: LockId) => (state(lock) === "shut" ? 0.5 : 1);
  const lit = (lock: LockId) => state(lock) === "next";

  return (
    <svg viewBox={`0 0 ${ROOM_SIZE.w} ${ROOM_SIZE.h}`} className="block h-auto w-full" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="salle-mur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#141831" />
          <stop offset="1" stopColor="#1f2442" />
        </linearGradient>
        <linearGradient id="salle-sol" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#151935" />
          <stop offset="1" stopColor="#0b0d1c" />
        </linearGradient>
        <radialGradient id="salle-alarme">
          <stop offset="0" stopColor="#f97066" stopOpacity="0.55" />
          <stop offset="1" stopColor="#f97066" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="salle-sortie">
          <stop offset="0" stopColor="#fff7d6" stopOpacity="0.95" />
          <stop offset="1" stopColor="#9fe1cb" stopOpacity="0.15" />
        </radialGradient>
        <pattern id="salle-briques" width="44" height="22" patternUnits="userSpaceOnUse">
          <rect width="44" height="22" fill="#5b2f2a" />
          <path d="M0 0.5H44M0 11.5H44M22 0V11M0 11V22M44 11V22" stroke="#2a1614" strokeWidth="1.6" />
        </pattern>
      </defs>

      {/* Walls, floor, ceiling light. */}
      <rect width="800" height="330" fill="url(#salle-mur)" />
      <polygon points="0,330 800,330 800,450 0,450" fill="url(#salle-sol)" />
      <path d="M0 330H800" stroke="#2e335c" strokeWidth="3" />
      {[90, 210, 330, 450, 570, 690].map((x) => (
        <path key={x} d={`M${x} 330L${x + (x - 400) * 0.6} 450`} stroke="#1d2140" strokeWidth="2" />
      ))}
      <rect x="250" y="0" width="300" height="8" fill="#2e335c" />
      <rect x="270" y="8" width="260" height="4" fill="#cecbf6" opacity="0.35" />

      {/* The alarm, still turning, and the clock stopped at the time of the alert. */}
      <circle cx="590" cy="40" r="70" fill="url(#salle-alarme)" className="motion-safe:animate-pulse" />
      <rect x="578" y="16" width="24" height="16" rx="5" fill="#f97066" />
      <rect x="404" y="36" width="104" height="42" rx="6" fill="#07080c" stroke="#2e335c" strokeWidth="2" />
      <text x="456" y="66" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="24" fontWeight="700" fill="#f97066">
        02:14
      </text>

      {/* Lock 4, network: the server rack and its firewall. */}
      <g opacity={dim("reseau")}>
        <rect x="40" y="90" width="104" height="280" rx="6" fill="#0f1224" stroke={c("reseau")} strokeWidth="2" />
        {Array.from({ length: 7 }, (_, i) => (
          <g key={i}>
            <rect x="50" y={102 + i * 36} width="84" height="28" rx="3" fill="#1d2140" />
            {[0, 1, 2].map((k) => (
              <circle
                key={k}
                cx={62 + k * 12}
                cy={116 + i * 36}
                r="3.5"
                fill={state("reseau") === "open" ? "#9fe1cb" : (i + k) % 3 === 0 ? "#f97066" : "#a5b4fc"}
                className={lit("reseau") && (i + k) % 3 === 0 ? "motion-safe:animate-pulse" : undefined}
              />
            ))}
            <rect x="100" y={112 + i * 36} width="26" height="8" rx="2" fill="#2e335c" />
          </g>
        ))}
        <rect x="52" y="352" width="80" height="12" rx="2" fill={c("reseau")} opacity="0.9" />
        <text x="92" y="361" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0f1224">
          PARE-FEU
        </text>
      </g>

      {/* Lock 3, forensics: a piece of old brick wall, one brick loose, a USB key behind it. */}
      <g opacity={dim("traces")}>
        <rect x="170" y="40" width="150" height="290" fill="url(#salle-briques)" />
        <rect x="170" y="40" width="150" height="290" fill="none" stroke="#2a1614" strokeWidth="3" />
        {state("traces") === "open" ? (
          <>
            <rect x="222" y="194" width="44" height="22" fill="#07080c" />
            <rect x="238" y="246" width="44" height="20" fill="#5b2f2a" stroke="#2a1614" strokeWidth="1.5" transform="rotate(12 260 256)" />
            <rect x="196" y="230" width="30" height="12" rx="2" fill={c("traces")} />
            <rect x="188" y="233" width="9" height="6" fill="#b8bce0" />
          </>
        ) : (
          <>
            <rect x="226" y="196" width="44" height="22" fill="#6e3a33" stroke={c("traces")} strokeWidth="2" />
            <rect x="268" y="203" width="10" height="6" rx="1" fill="#b8bce0" opacity="0.8" />
          </>
        )}
      </g>

      {/* The desk. */}
      <rect x="340" y="296" width="280" height="12" rx="2" fill="#3a3f4b" />
      <rect x="350" y="308" width="10" height="70" fill="#2a2e38" />
      <rect x="600" y="308" width="10" height="70" fill="#2a2e38" />

      {/* Lock 1, web: the guard's computer. */}
      <g opacity={dim("web")}>
        <rect x="364" y="160" width="126" height="96" rx="6" fill="#0f1224" stroke={c("web")} strokeWidth="2.5" />
        <rect x="372" y="168" width="110" height="80" rx="3" fill={state("web") === "open" ? "#0f3d36" : "#141831"} />
        {state("web") === "open" ? (
          <text x="427" y="214" textAnchor="middle" fontFamily="ui-monospace, monospace" fontSize="13" fontWeight="700" fill="#9fe1cb">
            ACCÈS OK
          </text>
        ) : (
          <>
            <text x="380" y="190" fontFamily="ui-monospace, monospace" fontSize="10" fill="#a5b4fc">
              Portail de
            </text>
            <text x="380" y="204" fontFamily="ui-monospace, monospace" fontSize="10" fill="#a5b4fc">
              maintenance
            </text>
            <rect x="380" y="214" width="90" height="10" rx="2" fill="#262b52" />
            <rect x="380" y="228" width="90" height="10" rx="2" fill="#262b52" />
            <rect x="382" y="216" width="2" height="6" fill="#a5b4fc" className={lit("web") ? "motion-safe:animate-pulse" : undefined} />
          </>
        )}
        <rect x="418" y="256" width="18" height="30" fill="#2a2e38" />
        <rect x="398" y="284" width="58" height="10" rx="3" fill="#2a2e38" />
      </g>

      {/* Lock 2, crypto: the desk drawer, a printed message inside. */}
      <g opacity={dim("crypto")}>
        {state("crypto") === "open" ? (
          <>
            <rect x="372" y="322" width="116" height="48" rx="3" fill="#2a2e38" stroke={c("crypto")} strokeWidth="2" />
            <rect x="380" y="314" width="100" height="16" fill="#1d2140" />
            <rect x="392" y="304" width="74" height="22" rx="1" fill="#eeeae0" transform="rotate(-4 430 315)" />
            <path d="M398 311h50M398 317h40" stroke="#4b5168" strokeWidth="2" transform="rotate(-4 430 315)" />
          </>
        ) : (
          <>
            <rect x="380" y="316" width="100" height="44" rx="3" fill="#2a2e38" stroke={c("crypto")} strokeWidth="2" />
            <rect x="414" y="334" width="32" height="7" rx="3" fill={c("crypto")} />
          </>
        )}
      </g>

      {/* Lock 5, reverse: a laptop with a program on its screen. */}
      <g opacity={dim("reverse")}>
        <polygon points="528,232 596,232 600,286 524,286" fill="#0f1224" stroke={c("reverse")} strokeWidth="2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x={536 + (i % 2) * 8}
            y={242 + i * 8}
            width={[40, 28, 34, 22, 30][i]}
            height="4"
            rx="1"
            fill={state("reverse") === "open" ? "#9fe1cb" : i === 2 ? "#f59e0b" : "#a5b4fc"}
            opacity="0.85"
          />
        ))}
        <polygon points="514,286 610,286 618,296 506,296" fill="#3a3f4b" />
      </g>

      {/* Lock 6, pwn: the exit door and its badge reader. */}
      <g opacity={dim("pwn")}>
        <rect x="672" y="50" width="76" height="22" rx="3" fill={open ? "#12b76a" : "#1d2140"} stroke="#2e335c" />
        <text x="710" y="66" textAnchor="middle" fontSize="12" fontWeight="700" fill={open ? "#0f1224" : "#b8bce0"}>
          SORTIE
        </text>
        <rect x="666" y="84" width="96" height="248" fill="#0b0d1c" stroke="#3a3f4b" strokeWidth="6" />
        {open ? (
          <>
            <rect x="669" y="87" width="90" height="242" fill="url(#salle-sortie)" />
            <polygon points="669,87 700,100 700,318 669,329" fill="#2a2e38" stroke={c("pwn")} strokeWidth="2" />
          </>
        ) : (
          <>
            <rect x="669" y="87" width="90" height="242" fill="#262b52" stroke={c("pwn")} strokeWidth="2" />
            <rect x="742" y="200" width="8" height="26" rx="2" fill="#b8bce0" />
          </>
        )}
        <rect x="636" y="196" width="20" height="40" rx="4" fill="#0f1224" stroke={c("pwn")} strokeWidth="2" />
        <circle cx="646" cy="206" r="4" fill={open ? "#12b76a" : "#f97066"} className={lit("pwn") ? "motion-safe:animate-pulse" : undefined} />
        <rect x="640" y="216" width="12" height="14" rx="2" fill="#2e335c" />
      </g>
    </svg>
  );
}
