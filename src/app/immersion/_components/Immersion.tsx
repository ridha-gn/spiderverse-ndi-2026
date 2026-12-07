"use client";

import Link from "next/link";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import type { Exhibit, Question } from "@/content/museum";
import { clientLogger } from "@/lib/logger/client";
import { ExhibitCard } from "../../(app)/_components/ExhibitCard";
import { SouvenirCard } from "../../(app)/_components/SouvenirCard";
import { ASSET_CREDITS } from "../credits";
import { LAST_MEMORY, type QuestNote } from "../../(app)/_lib/quest";
import { addQuestStep, hasQuestStep, useQuestSteps } from "../../(app)/_lib/quest-store";
import { restartQuest as restartQuestLive } from "../_lib/quest-restart";
import { saveSouvenir, useSavedSouvenirs } from "../../(app)/_lib/visit-store";
import { addToAlbum, currentPrefs, updatePrefs } from "../../(app)/mur/_lib/prefs";
import { chordAt, noteAt } from "../../(app)/mur/_lib/song";
import { playBell, playChord, playSound, soundOn, type MurSound } from "../../(app)/mur/_lib/sound";
import { POWER_TEXT } from "../../(app)/mur/_lib/wall";
import type { ArcadeEvent, ArcadeState } from "../_three/mur-3d";
import type { DuoChannel } from "../_lib/duo/duo-link";
import { refusal } from "../_lib/duo/duo-match";
import type { DuoPost } from "../_lib/duo/duo-rules";
import { ArcadePanel } from "./ArcadePanel";
import { AccessScreen } from "./AccessScreen";
import type { AccessBadgeId, AccessPhase } from "../_three/access-badges";
import { CyberPanel } from "./CyberPanel";
import { CasinoPanel } from "./CasinoPanel";
import { DiceTableBar } from "./DiceTableBar";
import { RouletteTableBar } from "./RouletteTableBar";
import { JackpotTableBar } from "./JackpotTableBar";
import { PokerTableBar } from "./PokerTableBar";
import { HowToPlay } from "../../(app)/table/_components/CasinoBar";
import { Jeton } from "../../(app)/table/_components/Jeton";
import { useSpin } from "../../(app)/table/_components/spin";
import { useCasino } from "../../(app)/table/_components/useCasino";
import { useCasinoMusic } from "../../(app)/table/_components/useCasinoMusic";
import { novaLine } from "../../(app)/table/_lib/ai/nova";
import { RARITY_LABEL } from "../../(app)/table/_lib/data/cards";
import type { TableCard, TableRoom } from "../../(app)/table/_lib/data/deck";
import type { TableView } from "../../(app)/table/_lib/store/view";
import { legendaryCount } from "../../(app)/table/_lib/games/collection";
import { CASINO_ROOM, isCasinoObject, novaView, type CasinoView } from "../_lib/casino";
import { POKER_COMPUTER, playsOnTable } from "../_lib/casino-tables";
import type { PokerPiece } from "../_lib/casino-poker";
import type { PokerCall } from "../../(app)/table/_lib/games/poker";
import { refresh as refreshCyber, useEscape } from "../../cyber-escape/_lib/client";
import { EQUIPMENT, nextStep, solvedCount } from "../../cyber-escape/_lib/game";
import { DECOR } from "../../cyber-escape/_lib/decor";
import { coffeeLine, coffeePrompt, newCoffee, newSnacks, snackLine, type Coffee, type Snacks } from "../../cyber-escape/_lib/room-life";
import { EnergyMeter } from "./EnergyMeter";
import { HealthMeter } from "./HealthMeter";
import { CYBER_ROOM, cyberSolved } from "../_lib/cyber";
import { ROOM_WELCOMES, checkInLine, exhibitNarration, hostLine, sentences, type CheckInLine, type HostLine } from "../_lib/narration";
import { checkIn, choicesOf, forgetsSaved, lineOf, type CheckIn, type CheckInEvent } from "../_lib/check-in";
import { NAME_MAX, type Visitor } from "../_lib/visitor";
import { deleteVisitor, findVisitor, forgetCode, register, saveCode, savedCode, sendProgress, type Answer } from "../_lib/visitor-client";
import {
  EMPTY,
  levelFor,
  levelLine,
  merge,
  reconcile,
  saveProgress,
  archivesEntry,
  startingProgress,
  storedProgress,
  withRoom,
  type Earned,
  type Progress,
} from "../_lib/progress";
import type { BadgeFace } from "../_three/badge-face";
import { balconyToReturnTo, knowsTheWelcome, rememberBalcony, rememberWelcome } from "../_lib/returning";
import { SILENT, browserVoice, createNarrator, silentVoice, type Narrator, type VoiceState } from "../_lib/narrator";
import { RECORDINGS, recordedVoice, type RecordedVoice } from "../_lib/recorded-voice";
import { withGuardVoice } from "../_lib/guard-voice";
import { guardLine } from "../_lib/guard-lines";
import { hostessLine, type HostessRoom } from "../_lib/hostess-lines";
import { withHostessVoices } from "../_lib/hostess-voice";
import type { DialogueView, MuseumApi, ReceptionEvent, RoomInfo, Target } from "../_three/engine";
import { RECEPTION } from "../_three/reception-plan";
import { GALLERY_ROOMS, galleryRoom } from "../_three/gallery-plan";
import { FLOORS, UPPER_INTROS, type MiniFloor } from "../_three/miniature-floors";
import { PASSAGE_NOTES, type Passage } from "../_three/couloir-plan";
import { GATE_NOTES } from "../_three/snack-gate";
import { Aide } from "./Aide";
import { ArchivePanel } from "./ArchivePanel";
import { archiveDrawer } from "../_lib/archive-drawer";
import { Ecoute } from "./Ecoute";
import { Carnet, Digicode, Feuillet, Noyau } from "./Quete";
import { RecommencerQuete } from "./RecommencerQuete";
import { InvitationDuo } from "./InvitationDuo";

/** « Visiter à deux »: loaded only when the visitor asks for it or opens a shared link (`?visite=`). */
const VisiteADeux = lazy(() => import("./VisiteADeux").then((m) => ({ default: m.VisiteADeux })));
import { DEFAULT_SETTINGS, Reglages, loadSettings, saveSettings, voiceVolume, type Settings } from "./Reglages";

type Props = {
  /** `intro` is the room's own introduction, shown on the plan of the museum. */
  rooms: (RoomInfo & { intro: string })[];
  /** The exhibits of every room. */
  exhibits: Exhibit[];
  questions: Question[];
  /** Ids of every souvenir of the museum, to show overall progress. */
  souvenirIds: string[];
  /** The « Casino des Souvenirs », played in the casino room: its cards and the museum's rooms. */
  tableCards: TableCard[];
  tableRooms: TableRoom[];
};

type Phase = "intro" | "loading" | "running" | "error";

const IDLE: CheckIn = { step: "idle" };
/** Under the field of the check-in: how long the name and the visitor ID are kept, and where to delete them. */
const KEPT = "Votre prénom et votre numéro sont gardés 12 mois après votre dernière visite. Vous pouvez les supprimer dans les Réglages.";
const NAME_LABEL = "Votre prénom ou un pseudonyme";
const CODE_LABEL = "Votre numéro de visiteur";

/** The field drawn in the hall during the check-in, if this step has one. */
function fieldOf(state: CheckIn): DialogueView["field"] {
  switch (state.step) {
    case "name":
      return { label: NAME_LABEL, value: state.value, error: state.error, hint: KEPT };
    case "creating":
      return { label: NAME_LABEL, value: state.name, error: null, hint: "Un instant, votre badge s’imprime…" };
    case "code":
      return { label: CODE_LABEL, value: state.value, error: state.error, hint: KEPT };
    case "finding":
      return { label: CODE_LABEL, value: state.code, error: null, hint: "Un instant, je cherche votre numéro dans le registre…" };
    default:
      return null;
  }
}

/**
 * The immersive visit: a first-person 3D museum (Three.js, loaded on demand)
 * with the museum's real content on top. Labels, quiz and progress are the
 * same components and the same saved state as the classic visit.
 */
export function Immersion({ rooms, exhibits, questions, souvenirIds, tableCards, tableRooms }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const api = useRef<MuseumApi | null>(null);
  /** The museum's voice: descriptions of the exhibits, welcome of each room. Only one thing is said at a time. */
  const narrator = useRef<Narrator | null>(null);
  const hostVoice = useRef<RecordedVoice | null>(null);
  /** The rooms whose welcome has been said during this visit: it is not said twice by itself. */
  const welcomed = useRef(new Set<string>());
  /** The visitor's choice (« Réglages »), read when a door is crossed. */
  const welcomesOn = useRef(true);
  const noticeTimer = useRef<number | undefined>(undefined);
  const tipsTimer = useRef<number | undefined>(undefined);
  const caseTimer = useRef<number | undefined>(undefined);
  const saved = useSavedSouvenirs();
  /** The secret quest: what the visitor has found so far (kept in the browser, like the souvenirs). */
  const quest = useQuestSteps();

  const [phase, setPhase] = useState<Phase>("intro");
  const [touch, setTouch] = useState(false);
  /** A computer (a mouse and a wide screen): only there is the poker played at its table, its card moved by hand. */
  const [computer, setComputer] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(POKER_COMPUTER);
    const update = () => setComputer(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const [areaName, setAreaName] = useState<string>(RECEPTION.name);
  /** The Cyber Escape game, kept by the server for this browser and shared with its own page: the security room of the 3D visit shows it. */
  const cyberGame = useEscape();
  const cyberRef = useRef(cyberGame.view);
  /** The view above is the server's answer (the guard cheers only what is solved after it). */
  const cyberLoaded = useRef(cyberGame.loaded);
  useEffect(() => {
    cyberRef.current = cyberGame.view;
    cyberLoaded.current = cyberGame.loaded;
    api.current?.setCyber(cyberSolved(cyberGame.view.stage), cyberGame.loaded);
  }, [cyberGame.view, cyberGame.loaded]);
  useEffect(() => {
    void refreshCyber();
  }, []);
  /** The casino, shared with its own pages (same server game): the room shows the wheel's stop, the card dealt, the case. */
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  // The brick wall's sounds read it from the engine's callbacks, which keep their first closure.
  const visitMuted = useRef(settings.muted);
  useEffect(() => {
    visitMuted.current = settings.muted;
  }, [settings.muted]);
  // Its sound effects stay silent while the visit is muted, and follow the visit's master volume.
  const casino = useCasino(tableCards, { allowed: !settings.muted, master: settings.master });
  const casinoRef = useRef(casino);
  useEffect(() => {
    casinoRef.current = casino;
  });
  const spin = useSpin();
  /**
   * While the roulette's ball runs or the jackpot's reels turn, the game as it was before the spin or the pull
   * (RouletteTableBar, JackpotTableBar): the chip count in the bar and the room's case and board wait for the ball or
   * the reels to land, as the screen does (nothing is told before). Null otherwise.
   */
  const [heldView, setHeldView] = useState<TableView | null>(null);
  const casinoNow = heldView ?? casino.view;
  const dealtNow = casinoNow?.round.current ?? null;
  const dealtCard = dealtNow ? casino.byId.get(dealtNow.card) : undefined;
  const wheelTurning = Boolean(dealtNow && spin.spinning && spin.card === dealtNow.card);
  const roomView: CasinoView = {
    stop: dealtNow ? { room: dealtNow.room, spin: spin.card === dealtNow.card ? spin.count : 0 } : null,
    card:
      dealtNow && dealtCard && !wheelTurning
        ? {
            title: dealtCard.title,
            roomName: dealtCard.roomName,
            revealed: dealtNow.kind ? { kind: dealtNow.kind, year: dealtCard.year, rarity: RARITY_LABEL[dealtCard.rarity] } : null,
          }
        : null,
    owned: casinoNow ? Object.keys(casinoNow.collection).length : 0,
    legendary: casinoNow ? legendaryCount(casinoNow.collection) : 0,
    dieFound: casinoNow?.eggs.die ?? false,
    // Nova's bubble in the room, and the station it points to: the same line as in its panel.
    nova: casinoNow ? novaView(novaLine({ ...casinoNow, owned: Object.keys(casinoNow.collection).length }, (slug) => tableRooms.find((r) => r.slug === slug)?.name ?? slug)) : { text: "", game: null },
  };
  const roomViewRef = useRef(roomView);
  useEffect(() => {
    roomViewRef.current = roomView;
  });
  /** « Comment jouer » on the first visit to the casino room, until the visitor has read it. */
  const [casinoGuide, setCasinoGuide] = useState(false);
  const casinoView = JSON.stringify(roomView);
  /** The dice of the table played have landed this many times (the table's bar tells the result then). */
  const [tableLanded, setTableLanded] = useState(0);
  /** The same for the roulette's ball. */
  const [rouletteLanded, setRouletteLanded] = useState(0);
  /** The same for the jackpot's reels. */
  const [jackpotLanded, setJackpotLanded] = useState(0);
  /** The same for the poker's card turned over and its chips moved. */
  const [pokerLanded, setPokerLanded] = useState(0);
  /** The poker's bar, for a card or chips put down on the felt after a drag. */
  const tableDrop = useRef<((piece: PokerPiece, zone: PokerCall | null) => void) | null>(null);
  /** The table's bar, for the controls clicked or tapped on the table in the room. */
  const tableControl = useRef<((control: string) => void) | null>(null);
  useEffect(() => {
    api.current?.setCasino(JSON.parse(casinoView));
  }, [casinoView]);
  const [nearby, setNearby] = useState<Target | null>(null);
  /** An access badge of the reception desk has been scanned: where its way to the challenge (and back) is. */
  const [access, setAccess] = useState<{ phase: AccessPhase; badge: AccessBadgeId | null }>({ phase: "idle", badge: null });
  const [openId, setOpenId] = useState<string | null>(null);
  /** The portal is open: the miniature museum is shown, with the plan beside it. */
  const [mapOpen, setMapOpen] = useState(false);
  /** The room chosen on the miniature museum. */
  const [mapRoom, setMapRoom] = useState<string | null>(null);
  /** The floor the miniature museum shows: the rotunda's rooms, or the games' rooms of the « Galerie haute ». */
  const [mapLevel, setMapLevel] = useState<MiniFloor>("bas");
  const [locked, setLocked] = useState(false);
  const [dark, setDark] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** The coffee machine of the security room: its cup, and the energy it has given the visitor. */
  const [coffee, setCoffee] = useState<Coffee>(newCoffee);
  /** The snacks beside it: the health they give, which makes slides longer. */
  const [snacks, setSnacks] = useState<Snacks>(newSnacks);
  const [running, setRunning] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The casino's music, in the casino room only, silent while the visit is muted (useCasinoMusic.ts).
  useCasinoMusic(casinoNow, { allowed: areaName === CASINO_ROOM && !settings.muted, master: settings.master });
  /** « Aide et commandes », opened from the entrance screen or from « Réglages ». */
  const [help, setHelp] = useState(false);
  /** The flashlight (F, or « Lampe » on phones). */
  const [lightOn, setLightOn] = useState(false);
  /** The passage behind the security room's exit door: the night-vision glasses, the key, the hatch (couloir-plan.ts). */
  const [passage, setPassage] = useState<Passage | null>(null);
  /** Immersive mode: the scene fills the screen, the site's header and links are gone. */
  const [immersive, setImmersive] = useState(false);
  /** The interface over the scene (where you are, buttons, reminders) can be hidden with H. */
  const [hud, setHud] = useState(true);
  /** The browser refuses to capture the mouse: looking around is done by holding the button. */
  const [dragOnly, setDragOnly] = useState(false);
  /** Reminder of the keys, shown for a few seconds. */
  const [tips, setTips] = useState(false);
  /** The paper the visitor is reading, and whether the journal is open. */
  const [doc, setDoc] = useState<QuestNote["id"] | null>(null);
  const [journal, setJournal] = useState(false);
  /** « Recommencer la quête » was pressed in the top bar: the question is on screen. */
  const [askRestart, setAskRestart] = useState(false);
  /** « Visiter à deux »: null in a solo visit (nothing of it loaded); the link's code, and whether its dialog is shown. */
  const [visite, setVisite] = useState<{ code: string | null; open: boolean } | null>(null);
  /** The shared visit once it is on: its code and how many are in it (the top bar's button). */
  const [visiteOn, setVisiteOn] = useState<{ code: string; count: number } | null>(null);
  /** « Le Mur à deux »: its link over the shared visit, while a visit is on. */
  const [duoLink, setDuoLink] = useState<DuoChannel | null>(null);
  const debugRef = useRef(false);
  /** Where « Visiter à deux » shows who is in the visit: just below the top bar, whatever its height (null while the interface is hidden). */
  const [rosterSlot, setRosterSlot] = useState<HTMLDivElement | null>(null);
  /** In the archives: the core has been woken and the last memory is coming back. */
  const [restoring, setRestoring] = useState(false);
  /** What the narrator is saying: the sentence is the subtitle. */
  const [voice, setVoice] = useState<VoiceState>(SILENT);
  /** The badge of the welcome: asked for, in the hand, read, around the neck. */
  const [badge, setBadge] = useState<"none" | "asked" | "held" | "presented" | "read" | "worn">("none");
  /** This browser has been through the welcome before: it may skip it. */
  const [returning, setReturning] = useState(false);
  /**
   * The check-in at the desk (check-in.ts): first visit or badge, the name or the visitor ID typed. Kept in a
   * ref as well, because the engine's callbacks keep the closure of the first render.
   */
  const checkRef = useRef<CheckIn>(IDLE);
  const [check, setCheck] = useState<CheckIn>(IDLE);
  /** The choice lit among those drawn in the hall. */
  const selectedRef = useRef(0);
  const [selected, setSelected] = useState(0);
  /** The hidden field the name or the visitor ID is typed in (it opens a phone's keyboard). */
  const fieldInput = useRef<HTMLInputElement>(null);
  /** The visitor's own badge, once the register knows them: shown in « Réglages ». In a ref too, for the engine's callbacks. */
  const [profile, setProfile] = useState<Visitor | null>(null);
  const profileRef = useRef<Visitor | null>(null);
  /** The badge's level and MVP card (progress.ts), kept on this device; in a ref, for the engine's callbacks. */
  const progressRef = useRef<Progress>(EMPTY);
  const [progress, setProgress] = useState<Progress>(EMPTY);
  /** « Niveau N · nouvelle salle : … », shown on the badge chip for a few seconds: a room's welcome cannot cover it. */
  const [levelNote, setLevelNote] = useState<string | null>(null);
  const levelTimer = useRef<number | undefined>(undefined);
  /** The MVP cutscene is playing: the page's keys wait, its caption is shown. */
  const [mvpScene, setMvpScene] = useState(false);
  /** The chip turns gold with the card: at the cutscene's end, not before. */
  const gold = progress.mvp && !mvpScene;
  /** « Le Mur de l'Oubli » on the wall of its room: the game's state while the visitor plays it, and its last news. */
  const [arcade, setArcade] = useState<ArcadeState | null>(null);
  const [arcadeNote, setArcadeNote] = useState<string | null>(null);
  /** « Le Mur à deux »: who can be invited from the screen (or why nobody can), and an invitation received. */
  const [duoInfo, setDuoInfo] = useState<{ partners: { seat: number; name: string }[]; reason: string | null; invitation: { seat: number; name: string; post: DuoPost } | null } | null>(null);
  /** The invitations already answered (their match id): asked once. */
  const answeredDuo = useRef(new Set<string>());

  // « Le Mur à deux »: the engine plays through the shared visit's link; twice a second the page looks at who is
  // in the room and whether someone is inviting this visitor.
  useEffect(() => {
    api.current?.setDuoLink(duoLink);
    if (!duoLink) {
      setDuoInfo(null);
      return;
    }
    const look = () => {
      const here = api.current?.state().area;
      const partners = duoLink.present().filter((p) => p.area === here).map(({ seat, name }) => ({ seat, name }));
      const reason = !duoLink.available()
        ? "Le Mur à deux est indisponible pour le moment."
        : partners.length === 0
          ? "Pour jouer à deux, votre partenaire doit être dans cette salle."
          : null;
      const invite = duoLink.invitations().find((i) => !answeredDuo.current.has(i.post.header.match)) ?? null;
      setDuoInfo((before) => {
        const next = { partners: reason === "Le Mur à deux est indisponible pour le moment." ? [] : partners, reason, invitation: invite };
        return JSON.stringify(before) === JSON.stringify(next) ? before : next;
      });
    };
    look();
    const timer = window.setInterval(look, 500);
    // A hidden tab stops drawing, and its partner would wait for it: the match is paused for both.
    const onHidden = () => {
      if (document.hidden) api.current?.arcade("pause");
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [duoLink, phase]);

  /** The answer to an invitation: accepted, the visitor walks to the screen; declined, the friend hears it. */
  function answerDuo(accept: boolean) {
    const invite = duoInfo?.invitation;
    if (!invite || !duoLink) return;
    answeredDuo.current.add(invite.post.header.match);
    setDuoInfo((d) => (d ? { ...d, invitation: null } : d));
    if (accept) {
      api.current?.duo({ accept: invite.post });
      return;
    }
    const answer = refusal(invite.post);
    duoLink.publish(answer);
    duoLink.urgent();
    window.setTimeout(() => {
      if (duoLink.outgoing() === answer) duoLink.publish(null);
    }, 3000);
  }

  function say(message: string, seconds = 4.5) {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), seconds * 1000);
  }

  /** The narrator says a room's welcome, from its first word. */
  function welcome(slug: string) {
    const text = ROOM_WELCOMES[slug];
    if (text) narrator.current?.speak({ id: `salle:${slug}`, kind: "room", sentences: sentences(text) });
  }

  // ---- The badge's level and the MVP card (progress.ts; everything here reads refs) ----

  function setVisitorProfile(visitor: Visitor | null) {
    profileRef.current = visitor;
    setProfile(visitor);
  }

  /** What the badge shows now: the visitor's name and ID (none for a guest), the level, the MVP card. */
  function badgeFace(): BadgeFace {
    const { rooms, mvp } = progressRef.current;
    const visitor = profileRef.current;
    return { name: visitor?.name ?? null, code: visitor?.code ?? null, level: levelFor(rooms), mvp };
  }

  /** The progress changed: kept on this device, and every badge card reprinted. */
  function keepProgress(next: Progress) {
    progressRef.current = next;
    setProgress(next);
    saveProgress(next);
    api.current?.setVisitor(badgeFace());
  }

  /**
   * « Supprimer mon profil », or a badge the register no longer knows: back to a guest's badge, level 1. The
   * empty progress is kept (not removed), so that the quest's journal never gives the MVP card back (startingProgress).
   */
  function forgetProgress() {
    keepProgress(EMPTY);
  }

  /**
   * The register adds what this device holds (never removes anything). Everything is sent each time, so a send
   * that failed is made good by the next one. A failure is logged without the visitor ID.
   */
  async function postProgress(code: string, add: Earned) {
    const reply = await sendProgress(code, add);
    if (!reply.ok) {
      clientLogger.warn("Musée · Badge visiteur", "Progression du badge non enregistrée", { reason: reply.reason });
      return;
    }
    if (profileRef.current?.code === code) setVisitorProfile(reply.visitor);
    // Rooms visited on another device come back with the answer.
    const local = progressRef.current;
    if (local.owner !== code) return;
    const both = merge(local, reply.visitor);
    if (both.rooms.length !== local.rooms.length || both.mvp !== local.mvp) keepProgress({ owner: code, ...both });
  }

  /** Sends this device's progress, if it belongs to the visitor whose badge it is. */
  function sendOwnProgress() {
    const { owner, rooms, mvp } = progressRef.current;
    const visitor = profileRef.current;
    if (visitor && owner === visitor.code) void postProgress(visitor.code, { rooms, mvp });
  }

  /** The register has answered for this visitor: whose progress this device keeps now, and what to send (progress.ts). */
  function reconcileWith(visitor: Visitor, how: "new" | "existing") {
    const { progress: next, post } = reconcile(progressRef.current, visitor, how);
    keepProgress(next);
    if (post) void postProgress(visitor.code, post);
  }

  /** A counted room entered for the first time: the level rises. The line to say, if any. */
  function countRoom(id: string, name: string): string | null {
    const before = progressRef.current;
    const next = withRoom(before, id);
    if (next === before) return null;
    keepProgress(next);
    sendOwnProgress();
    // The archives, the first time: the MVP cutscene's caption is the one message.
    if (id === "archives" && !next.mvp) return null;
    const line = levelLine(levelFor(next.rooms), name);
    setLevelNote(line);
    window.clearTimeout(levelTimer.current);
    levelTimer.current = window.setTimeout(() => setLevelNote(null), 6000);
    return line;
  }

  /** The UV mission is complete: the badge becomes the gold MVP card, in a cutscene. */
  function earnMvp() {
    setMvpScene(true);
    // The cutscene first: the cards only turn gold at its end.
    api.current?.playMvp();
    keepProgress({ ...withRoom(progressRef.current, "archives"), mvp: true });
    sendOwnProgress();
    if (api.current?.state().cutscene !== "mvp") mvpDone();
  }

  function mvpDone() {
    setMvpScene(false);
    say("Vous avez trouvé les Archives Oubliées. Le musée lui-même ne s’en souvenait plus.");
  }

  function enterArea(name: string, id = "") {
    setAreaName(name);
    // What was being said belongs to the place the visitor has just left.
    narrator.current?.stop();
    countRoom(id, name);
    /** A room's own message, after the new level when there is one. */
    const tell = (message: string) => say(message);
    if (name === CYBER_ROOM) {
      // The security room: where the mission stands, and the object to go to.
      const game = cyberRef.current;
      const next = EQUIPMENT[nextStep(game.stage)].name;
      tell(
        game.stage.exit
          ? "L’Effaceur est arrêté, la porte de sortie est ouverte. Le onzième souvenir est sauvé."
          : !game.started || solvedCount(game.stage) === 0
            ? `02 h 14, alerte aux Archives : L’Effaceur efface les souvenirs du musée. Trois défis à résoudre, puis le code d’arrêt à la porte. Commencez par ${next}.`
            : `Reprise de la mission : prochaine étape, ${next}.`,
      );
      return;
    }
    if (name === CASINO_ROOM) {
      // The casino: Nova greets the visitor, with what fits their game so far; the rules on the first visit.
      const game = casinoRef.current.view;
      if (game) tell(novaLine({ ...game, owned: Object.keys(game.collection).length }, (slug) => tableRooms.find((r) => r.slug === slug)?.name ?? slug).text);
      if (game && !game.guideSeen) setCasinoGuide(true);
      return;
    }
    const room = rooms.find((r) => r.name === name);
    if (!room || !welcomesOn.current || welcomed.current.has(room.slug)) return;
    welcomed.current.add(room.slug);
    welcome(room.slug);
  }

  const stopVoice = () => narrator.current?.stop();

  /** The receptionist says one of their lines; `end` hears whether it was said to its last word. */
  function hostSays(key: HostLine, end?: (said: boolean) => void) {
    narrator.current?.speak({ ...hostLine(key), end });
  }

  // ---- The check-in (everything here reads refs: the engine calls it with its first closure) ----

  /** The choices and the field of the check-in, drawn in the hall; none once it is over. */
  function drawCheckIn() {
    const state = checkRef.current;
    const choices = choicesOf(state);
    const field = fieldOf(state);
    api.current?.showDialogue(choices.length > 0 || field ? { choices: choices.map((c) => c.label), selected: selectedRef.current, field } : null);
  }

  /** Lights another choice (the mouse over it, the arrows, the focus of its button). */
  function selectChoice(index: number) {
    if (index < 0 || index >= choicesOf(checkRef.current).length || index === selectedRef.current) return;
    selectedRef.current = index;
    setSelected(index);
    drawCheckIn();
  }

  /** A choice confirmed: clicked, tapped, its number typed, or Entrée on the lit one. -1 is the field: it takes the focus. */
  function confirmChoice(index: number) {
    if (index < 0) {
      fieldInput.current?.focus({ preventScroll: true });
      return;
    }
    const choice = choicesOf(checkRef.current)[index];
    if (choice) checkInStep({ type: "choose", id: choice.id });
  }

  /** The receptionist says one of the check-in lines; `end` hears whether it was said to its last word. */
  function checkInSays(key: CheckInLine, end?: (said: boolean) => void) {
    narrator.current?.speak({ ...checkInLine(key), end });
  }

  /** The badge can be taken out of the pocket: from here the welcome goes on as it always has. */
  function askForBadge(said: boolean) {
    api.current?.askBadge();
    setBadge((step) => (step === "none" ? "asked" : step));
    if (said) hostSays("badge");
  }

  /** The register's answer, as the check-in's next step. */
  async function answered(request: Promise<Answer>, success: "found" | "created", code?: string) {
    const reply = await request;
    // A badge deleted on another device: the progress this device kept for it goes too.
    if (!reply.ok && reply.reason === "not-found" && code && progressRef.current.owner === code) forgetProgress();
    if (reply.ok) checkInStep({ type: success, visitor: reply.visitor });
    else if (reply.reason === "not-found" || reply.reason === "down") checkInStep({ type: reply.reason });
    else checkInStep({ type: reply.reason, error: reply.message });
  }

  /** The visitor's own badge comes out of the printer on the counter; then the welcome goes on. */
  function handOver(found: Visitor, how: "new" | "saved" | "typed", line: CheckInLine) {
    saveCode(found.code);
    setVisitorProfile(found);
    // The badge's level and MVP card: a new badge takes over the guest's progress, an existing one has its own.
    reconcileWith(found, how === "new" ? "new" : "existing");
    api.current?.printBadge();
    // On screen only: the name and the visitor ID are never logged. Longer for a new number, to be noted.
    say(`Badge imprimé au nom de ${found.name} · numéro ${found.code}`, how === "new" ? 15 : 6);
    checkInSays(line, (said) => {
      if (how !== "new" || !said) return askForBadge(said);
      checkInSays("keepCode", askForBadge);
    });
  }

  /** One step of the check-in, and what comes with it: the choices drawn, the receptionist's line, the register asked. */
  function checkInStep(event: CheckInEvent) {
    const previous = checkRef.current;
    const next = checkIn(previous, event);
    if (next === previous) return;
    checkRef.current = next;
    if (next.step !== previous.step) selectedRef.current = 0;
    // Rendered at once, so that a field that has just opened takes the focus within the same click or tap:
    // that is what lets a phone open its keyboard.
    flushSync(() => {
      setCheck(next);
      setSelected(selectedRef.current);
    });
    if (forgetsSaved(previous, next)) forgetCode();
    drawCheckIn();
    const line = lineOf(next, previous);
    if (next.step === "lookup" || next.step === "finding") void answered(findVisitor(next.code), "found", next.code);
    else if (next.step === "creating") void answered(register(next.name), "created");
    else if (next.step === "badge") return handOver(next.visitor, next.how, line ?? "found");
    else if (next.step === "guest") return checkInSays("guest", askForBadge);
    if (line) checkInSays(line);
    if (next.step === "name" || next.step === "code") fieldInput.current?.focus({ preventScroll: true });
  }

  /** A visitor ID kept on this device, looked up quietly (no check-in): their badge is printed with their name. */
  async function recogniseQuietly() {
    const code = savedCode();
    if (!code) return;
    const reply = await findVisitor(code);
    if (reply.ok) {
      setVisitorProfile(reply.visitor);
      reconcileWith(reply.visitor, "existing");
    } else if (reply.reason === "not-found") {
      forgetCode();
      // Deleted on another device: the progress this device kept for that badge goes too.
      if (progressRef.current.owner === code) forgetProgress();
    }
  }

  /**
   * The welcome at the desk, step by step. Each step follows what the visitor does, not what was
   * heard: cutting the voice short never blocks it, the badge still gets read and the doors still open.
   */
  function reception(event: ReceptionEvent) {
    if (event === "greet") {
      api.current?.hostGesture("wave");
      // Then the check-in: first visit or badge. The badge is asked for once it is over.
      hostSays("welcome", () => checkInStep({ type: "greet", saved: savedCode() }));
    } else if (event === "taken") {
      setBadge("held");
    } else if (event === "presented") {
      setBadge("presented");
    } else if (event === "read") {
      setBadge("read");
      // The badge is good: she nods as she says so.
      api.current?.hostGesture("nod");
      const open = () => {
        api.current?.openHall();
        api.current?.hostGesture("present");
      };
      hostSays("recognised", (said) => {
        api.current?.wearBadge();
        if (!said) return open();
        hostSays("neck", (heard) => {
          open();
          if (heard) hostSays("farewell");
        });
      });
    } else if (event === "worn") {
      setBadge("worn");
      rememberWelcome();
    } else {
      say("Les portes s’ouvriront dès que votre badge aura été lu à l’accueil.");
    }
  }

  /** « Supprimer mon profil » in « Réglages »: the register forgets the visitor, and so does this device. */
  async function deleteProfile(): Promise<boolean> {
    const code = profileRef.current?.code ?? savedCode();
    if (!code || !(await deleteVisitor(code))) return false;
    forgetCode();
    setVisitorProfile(null);
    forgetProgress();
    return true;
  }

  /** « Passer l’accueil »: a returning visitor keeps their badge on and walks straight to the doors. */
  function skipReception() {
    // No check-in: whatever was asked is put away first, because stopping the voice ends the welcome, and the
    // end of the welcome must not ask anything any more. The visitor ID this device keeps, if any, is looked up.
    checkRef.current = checkIn(checkRef.current, { type: "skip" });
    setCheck(checkRef.current);
    api.current?.showDialogue(null);
    api.current?.skipReception();
    narrator.current?.stop();
    api.current?.hostGesture("present");
    void recogniseQuietly();
  }

  /** « Jouer » in a room of the « Galerie haute »: the game opens in its own page; coming back leads to the balcony. */
  function play(target: Extract<Target, { kind: "play" }>) {
    rememberBalcony(target.slug);
    // The browser's « Précédent » comes back to the balcony too, not to the reception desk.
    window.history.replaceState(window.history.state, "", "/immersion?depuis=galerie");
    if (document.pointerLockElement) document.exitPointerLock();
    window.location.assign(target.href);
  }

  /** What the brick wall says and plays, event by event: the same words and sounds as on the /mur page. */
  function onArcade(state: ArcadeState | null, happened: ArcadeEvent[]) {
    setArcade(state);
    if (!state) {
      setArcadeNote(null);
      return;
    }
    const audible = () => soundOn(currentPrefs(), visitMuted.current);
    const sound = (name: MurSound) => audible() && playSound(name);
    /** A short buzz on a phone, only with the sound on and motion not reduced. */
    const buzz = (pattern: number | number[]) => {
      if (!audible() || !window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      navigator.vibrate?.(pattern);
    };
    const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
    // The last note rung in this batch: a cleared room ends its phrase on the chord of that bar.
    let note = 0;
    const partner = state.duo?.partner ?? "Votre partenaire";
    for (const e of happened) {
      if (e.type === "duo") {
        // « Le Mur à deux »: the same sounds and words as alone, and the partner's news.
        const d = e.event;
        if (d.type === "raquette") sound("raquette");
        else if (d.type === "casse") {
          note = d.note;
          if (audible()) playBell(noteAt(d.note));
          buzz(12);
          const found = exhibits.find((x) => x.id === d.id);
          if (found) setArcadeNote(`Photo : ${found.title} (${found.year})${found.kind === "futur" ? " · Souvenir du futur — imaginé" : ""}`);
        } else if (d.type === "souvenir") {
          updatePrefs((p) => addToAlbum(p, d.id));
          sound("photo");
          buzz(30);
          const found = exhibits.find((x) => x.id === d.id);
          if (found) setArcadeNote(`Souvenir retrouvé : ${found.title}.`);
        } else if (d.type === "rangee") {
          // Every case of the room is open: its souvenirs are saved for both players, as alone.
          if (audible()) playChord(chordAt(note));
          buzz([40, 30, 40]);
          const room = rooms.find((r) => r.slug === d.room);
          exhibits.filter((x) => x.room === d.room && x.kind === "futur").forEach((x) => saveSouvenir(x.id));
          setArcadeNote(`Salle libérée ensemble : ${room?.name ?? "une salle"}. Ses souvenirs du futur sont sauvés.`);
        } else if (d.type === "combo") {
          if (d.n >= 3) sound("bonus");
          setArcadeNote(`Combo ×${Math.min(d.n, 5)}.`);
        } else if (d.type === "duo-combo") {
          sound("bonus");
          setArcadeNote("Combo à deux : vos deux balles ont ouvert des vitrines coup sur coup.");
        } else if (d.type === "bonus") {
          sound("bonus");
          setArcadeNote(`« ${POWER_TEXT[d.power].name} » : ${POWER_TEXT[d.power].effect}.`);
        } else if (d.type === "balle-perdue") {
          sound("perdue");
          setArcadeNote(d.lives > 0 ? `Balle perdue. Il vous reste ${plural(d.lives, "balle")} à deux.` : "Dernière balle perdue.");
        } else if (d.type === "effaceur-arrive") {
          sound("page");
          setArcadeNote("L’Effaceur arrive : touchez-le ensemble.");
        } else if (d.type === "effaceur-touche") {
          sound("bonus");
          buzz(20);
          if (d.hp > 0) setArcadeNote(`Touché ! Encore ${d.hp}.`);
        } else if (d.type === "compte") sound("touche");
        else if (d.type === "gagne" || d.type === "perdu") {
          sound(d.type === "gagne" ? "gagne" : "fin");
          setArcadeNote(
            d.type === "gagne"
              ? `L’Effaceur est vaincu, ensemble ! Score d’équipe : ${state.score}.`
              : `Le mur tient bon. Score d’équipe : ${state.score}, ${plural(state.cleared.length, "salle")} libérée${state.cleared.length > 1 ? "s" : ""}.`,
          );
        } else if (d.type === "partenaire-silence") setArcadeNote(`${partner} ne répond plus… La partie continue.`);
        else if (d.type === "partenaire-retour") setArcadeNote(`${partner} est de retour.`);
        else if (d.type === "partenaire-parti") setArcadeNote(`${partner} a quitté la partie : vous continuez seul.`);
        else if (d.type === "sans-vous") setArcadeNote("La connexion s’est perdue trop longtemps : la partie a continué sans vous.");
        else if (d.type === "invitation-acceptee") setArcadeNote(`${partner} a accepté : la partie commence !`);
        else if (d.type === "invitation-refusee") setArcadeNote(`${partner} a décliné l’invitation.`);
        else if (d.type === "invitation-expiree") setArcadeNote("L’invitation est restée sans réponse.");
        continue;
      }
      if (e.type === "touche") sound("touche");
      else if (e.type === "raquette") sound("raquette");
      else if (e.type === "bord") sound("bord");
      else if (e.type === "casse") {
        // Each broken case rings the next note of the hall's lullaby.
        note = e.note;
        if (audible()) playBell(noteAt(e.note));
        buzz(12);
        const found = exhibits.find((x) => x.id === e.id);
        // The screen shows the memory's photo falling; screen readers hear what it shows.
        if (found) setArcadeNote(`Photo : ${found.title} (${found.year})${found.kind === "futur" ? " · Souvenir du futur — imaginé" : ""}`);
      } else if (e.type === "souvenir") {
        updatePrefs((p) => addToAlbum(p, e.id));
        sound("photo");
        buzz(30);
        const found = exhibits.find((x) => x.id === e.id);
        if (found) setArcadeNote(`Souvenir retrouvé : ${found.title}.`);
      } else if (e.type === "oublie") {
        const found = exhibits.find((x) => x.id === e.id);
        if (found) setArcadeNote(`Souvenir oublié : ${found.title}. On le retrouvera à la prochaine partie.`);
      } else if (e.type === "rangee") {
        // Every case of the room is open: its souvenirs are saved, as on the /mur page.
        if (audible()) playChord(chordAt(note));
        buzz([40, 30, 40]);
        const room = rooms.find((r) => r.slug === e.room);
        exhibits.filter((x) => x.room === e.room && x.kind === "futur").forEach((x) => saveSouvenir(x.id));
        setArcadeNote(`Salle libérée : ${room?.name ?? "une salle"}. Ses souvenirs du futur sont sauvés.`);
      } else if (e.type === "salle") {
        const room = rooms.find((r) => r.slug === e.room);
        // The finale is the last level, after the rooms.
        setArcadeNote(e.room === "effaceur" ? `Finale : L’Effaceur.` : `Salle ${e.index + 1} sur ${state.levels - 1} : ${room?.name ?? ""}.`);
      } else if (e.type === "compte") {
        sound(e.n === 0 ? "raquette" : "touche");
        if (e.n === 0) setArcadeNote("C’est parti !");
      } else if (e.type === "combo") {
        if (e.n >= 3) sound("bonus");
        setArcadeNote(`Combo ×${Math.min(e.n, 5)} : ${e.points} points.`);
      } else if (e.type === "bonus-tombe") {
        setArcadeNote(`Un bonus tombe : « ${POWER_TEXT[e.power].name} ». Attrapez-le avec la raquette.`);
      } else if (e.type === "bonus") {
        sound("bonus");
        setArcadeNote(`« ${POWER_TEXT[e.power].name} » : ${POWER_TEXT[e.power].effect}.`);
      } else if (e.type === "filet") {
        sound("bonus");
        setArcadeNote("La fusée réutilisable renvoie la balle en jeu.");
      } else if (e.type === "balle-perdue") {
        sound("perdue");
        if (e.lives > 0) setArcadeNote(`Balle perdue. Il vous reste ${plural(e.lives, "balle")}.`);
      } else if (e.type === "effaceur-arrive") {
        sound("page");
        setArcadeNote(`L’Effaceur arrive : il efface le passé. Touchez-le ${state.boss?.max === 5 ? "cinq" : "huit"} fois.`);
      } else if (e.type === "renfort") {
        setArcadeNote((before) => `${before ?? ""} Le musée vous rend une balle.`.trim());
      } else if (e.type === "effaceur-touche") {
        sound("bonus");
        buzz(20);
        if (e.hp > 0) setArcadeNote(`Touché ! Encore ${e.hp}.`);
      } else if (e.type === "gomme") {
        sound("perdue");
        setArcadeNote(`Une gomme ! La raquette rétrécit.`);
      } else if (e.type === "effaceur-vaincu") {
        sound("gagne");
        buzz([60, 40, 60, 40, 120]);
      } else if (e.type === "perdu" || e.type === "gagne") {
        const finale = state.boss !== null;
        if (e.type === "perdu") sound("fin");
        else if (!finale) sound("gagne");
        updatePrefs((p) => (state.score > p.best ? { ...p, best: state.score } : p));
        setArcadeNote(
          e.type === "gagne"
            ? finale
              ? `L’Effaceur est vaincu. Le musée est sauvé ! Score : ${state.score}.`
              : `Le musée est revenu ! Score : ${state.score}.`
            : finale
              ? `L’Effaceur s’enfuit… Score : ${state.score}. Vos souvenirs sauvés le restent.`
              : `Le mur tient bon. Score : ${state.score}, ${plural(state.cleared.length, "salle")} libérée${state.cleared.length > 1 ? "s" : ""}, et vos souvenirs sauvés le restent.`,
        );
      }
    }
  }

  async function start() {
    if (!container.current) return;
    setPhase("loading");
    // Created on the visitor's click: browsers only let a page speak after one.
    // The receptionist's lines, the guard's and the hostesses' are their own recorded voices; everything else is said
    // by the device's voice.
    hostVoice.current ??= recordedVoice(browserVoice(), withHostessVoices(withGuardVoice(RECORDINGS)));
    narrator.current ??= createNarrator({ voice: hostVoice.current, silent: silentVoice() }, (state) => {
      setVoice(state);
      // The room's atmosphere steps back while the voice is heard.
      api.current?.setNarrating(state.status === "speaking" && state.voiced);
      api.current?.hostSpeaks(state.status === "speaking" && state.kind === "reception");
      api.current?.guardSpeaks(state.status === "speaking" && state.kind === "guard");
      // « hotesse:mur:greet »: the hostess of the Mur hall is the one talking.
      api.current?.hostessSpeaks(state.status === "speaking" && state.kind === "hostess" ? ((state.id?.split(":")[1] as HostessRoom | undefined) ?? null) : null);
    });
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const params = new URLSearchParams(window.location.search);
    const debug = params.has("debug");
    const balcony = params.get("depuis") === "galerie" ? (balconyToReturnTo() ?? "galerie-archives") : null;
    // From the Cyber Escape page: straight into its security room; from the table's page, into the casino.
    const salle = params.get("salle");
    const start = salle === "cyber-escape" ? "galerie-archives" : salle === "casino" ? "galerie-table" : null;
    setTouch(isTouch);
    setReturning(knowsTheWelcome());
    // The badge's progress, before the engine enters its first area (which may count a room). A visitor who
    // reached the archives before levels existed gets the MVP card quietly, without the cutscene.
    const stored = storedProgress();
    const kept = startingProgress(stored, hasQuestStep("archives"), savedCode());
    if (kept !== stored) saveProgress(kept);
    progressRef.current = kept;
    setProgress(kept);
    try {
      const { createMuseum } = await import("../_three/engine");
      const museum = createMuseum(
        container.current,
        { rooms, exhibits: exhibits.map(({ id, room, kind, year, title, icon }) => ({ id, room, kind, year, title, icon })) },
        {
          onArea: enterArea,
          onNearby: setNearby,
          onAccess: (phase, badge) => setAccess({ phase, badge }),
          onInspect: (id) => {
            setOpenId(id);
            // A description left on pause has no button once its card is closed: it ends there.
            if (!id && narrator.current?.state().status === "paused") narrator.current.stop();
          },
          onOverview: setMapOpen,
          onRoomPick: setMapRoom,
          onMapFloor: setMapLevel,
          onChoice: confirmChoice,
          onChoiceHover: selectChoice,
          onClosedDoor: (name) => say(`${name} n’est pas encore ouverte en 3D. Elle vous attend dans la visite classique.`),
          onPlay: play,
          onArcade,
          onLight: (mode) => setLightOn(mode !== "off"),
          onQuest: (event) => {
            if (event.type === "found") {
              addQuestStep("pin");
              say("Quatre chiffres sont gravés sur le socle. Ils sont notés dans votre carnet.");
            } else if (event.type === "open") {
              addQuestStep(event.what);
              say(event.what === "stairs" ? "Le panneau cède. Derrière le mur, un escalier descend." : "Carte acceptée. La porte s’ouvre.");
            } else if (event.type === "refused") {
              say("La porte reste fermée. Son lecteur attend une carte d’accès.");
            } else if (event.type === "enter") {
              const first = !hasQuestStep("archives");
              addQuestStep("archives");
              // The UV mission is complete: the gold MVP card, in a cutscene; the line follows it (mvpDone).
              const entry = archivesEntry(progressRef.current, first);
              if (entry === "mvp") earnMvp();
              else if (entry === "line") say("Vous avez trouvé les Archives Oubliées. Le musée lui-même ne s’en souvenait plus.");
            } else if (event.type === "read") {
              // The sheet beside the panel: read where it hangs, kept in the journal.
              addQuestStep(event.what);
              setDoc(event.what);
            } else if (event.type === "restored") {
              // Saved only now: the visitor has watched the memory come back to its end.
              addQuestStep("memory");
              setRestoring(false);
            } else if (event.item === "card") {
              addQuestStep("card");
              say("Carte d’accès ajoutée à votre carnet.");
            } else {
              // A paper: it is unfolded at once, and kept in the journal.
              addQuestStep(event.item);
              if (event.item === "paper") addQuestStep("clue");
              setDoc(event.item);
            }
          },
          onReception: reception,
          onLock: setLocked,
          onLockRefused: () => {
            setDragOnly(true);
            say("Ce navigateur ne capture pas la souris : maintenez le clic et faites glisser pour regarder.");
          },
          onFade: setDark,
          onCoffee: (next, drank) => {
            setCoffee(next);
            // After a cup, a line; the first one also says what the post-it on the cups says (the corner's tip).
            if (drank) say(next.cups === 1 ? `${coffeeLine(1)} ${DECOR.coffee.text}` : coffeeLine(next.cups));
          },
          // The guard of the security room: his lines are said like the receptionist's (his recorded voice when there is one).
          onGuardLine: (line) => narrator.current?.speak(guardLine(line)),
          // The hostesses of the Mur hall and the casino: their lines too, in their own recorded voices.
          onHostessLine: (room, line) => narrator.current?.speak(hostessLine(room, line)),
          // The glasses given, put on or off, the key taken, the hatch tried: what changed, and a line about it.
          onPassage: (view, note) => {
            setPassage(view.passage);
            if (note) say(PASSAGE_NOTES[note]);
          },
          onGate: (note) => say(GATE_NOTES[note]),
          onMvpDone: mvpDone,
          onSnacks: (next, ate) => {
            setSnacks(next);
            // After a snack, a line; the first one also says the corner's tip (lock your screen before a break).
            if (ate) say(next.eaten === 1 ? `${snackLine(1)} ${DECOR.snacks.text}` : snackLine(next.eaten));
          },
          // The table played in the room (the dice, the roulette, the jackpot): its bar decides what a control does, and
          // tells the result once the dice, the ball or the reels land.
          onTableControl: (_game, control) => tableControl.current?.(control),
          onTableLanded: (game) => {
            if (game === "des") setTableLanded((n) => n + 1);
            else if (game === "roulette") setRouletteLanded((n) => n + 1);
            else if (game === "jackpot") setJackpotLanded((n) => n + 1);
            else setPokerLanded((n) => n + 1);
          },
          // The poker's card or chips put down on the felt (a computer): its bar decides (the card on a zone answers).
          onTableDrop: (_game, piece, zone) => tableDrop.current?.(piece, zone),
        },
        {
          touch: isTouch,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          debug,
          balcony,
          start,
          lips: () => hostVoice.current?.mouth() ?? null,
        },
      );
      const stored = loadSettings();
      setSettings(stored);
      museum.setSaved(saved, false);
      museum.setQuest(quest, false);
      museum.setCyber(cyberSolved(cyberRef.current.stage), cyberLoaded.current);
      museum.setCasino(roomViewRef.current);
      museum.setAudio(stored);
      museum.setSensitivity(stored.sensitivity);
      museum.setVisitor(badgeFace());
      narrator.current.setVolume(voiceVolume(stored));
      welcomesOn.current = stored.welcomes;
      api.current = museum;
      // Back from a game, or sent straight into a room: the badge is already around the visitor's neck.
      if (balcony || start) {
        museum.skipReception();
        void recogniseQuietly();
      }
      if (debug) {
        (window as unknown as { __musee3d?: MuseumApi }).__musee3d = museum;
        (window as unknown as { __museeVoix?: Narrator }).__museeVoix = narrator.current;
      }
      setPhase("running");
      debugRef.current = debug;
      // A shared link: the visit's dialog checks its code (and the multiplayer code is loaded only now).
      const shared = params.get("visite");
      if (shared !== null) setVisite({ code: shared.trim().toUpperCase(), open: true });
      showTips();
      museum.requestLock();
    } catch (error) {
      clientLogger.exception("Musée · Immersion", error, { step: "démarrage de la scène 3D" });
      setPhase("error");
    }
  }

  // A souvenir saved in the panel comes back to life in the room.
  useEffect(() => {
    api.current?.setSaved(saved, true);
  }, [saved]);

  // The quest's objects follow its progress: a paper taken is gone, the case opens when the code is right.
  useEffect(() => {
    api.current?.setQuest(quest, true);
  }, [quest]);

  // While a paper, the journal or the words of the core are on screen the visitor stands still and the mouse is free.
  const telling = openId === "quest:core" && !quest.includes("memory");
  useEffect(() => {
    api.current?.setReading(Boolean(doc) || journal || telling || help || askRestart || Boolean(visite?.open));
  }, [doc, journal, telling, help, askRestart, visite?.open]);

  // Tell the engine how much of the view the panel hides, so that the examined
  // object stays centred in what is left (beside the panel, or above it on a phone).
  useEffect(() => {
    const element = panel.current;
    if (!openId && !mapOpen) return;
    if (!element) {
      api.current?.setPanel(0, 0);
      return;
    }
    // Keyboard and screen-reader users land in the panel; without scrolling, because
    // the panel is still sliding in from outside the screen at this point.
    element.querySelector("button")?.focus({ preventScroll: true });
    const measure = () => {
      const box = element.getBoundingClientRect();
      const beside = window.innerWidth >= 640;
      // The words of the core are written under it, on every screen: the core moves up to stay clear of them
      // (their block starts with a fade, which hides nothing). While the memory comes back, nothing is written.
      if (telling) api.current?.setPanel(0, restoring ? 0 : box.height * 0.62);
      else api.current?.setPanel(beside ? box.width : 0, beside ? 0 : box.height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [openId, mapOpen, telling, restoring]);

  // The plan shows another room, or the whole museum again: back to the top of the panel.
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [mapRoom, mapLevel]);

  // Leaving the browser's full screen (Esc, a system gesture) leaves the immersive mode too.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setImmersive(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Keys that work even while the mouse is captured, when no button can be clicked.
  // They are read by the letter printed on the key, unlike the walking keys.
  useEffect(() => {
    if (phase !== "running") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as HTMLElement | null)?.closest?.("input:not([type=range]), textarea, select")) return;
      if (doc || journal || help || askRestart || visite?.open) return; // the paper, the journal, the help, the question and the visit's dialog have their own keys
      if (mvpScene) return; // the MVP cutscene: only Échap and E, which the engine hears, skip it
      if (atTable) return; // at a table, the keys are the game's (E and Échap still leave it: the engine's)
      const key = event.key.toLowerCase();
      if (key === "j" && quest.length > 0 && !busy) setJournal(true);
      else if (key === "m") toggleMap();
      else if (key === "n") toggleMute();
      else if (key === "x") stopVoice(); // V is the ultraviolet light
      else if (key === "h") toggleHud();
      else if (key === "p") toggleImmersive();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // While the check-in asks, its choices answer the keyboard before anything else: ↑ ↓ light one, 1 to 3
  // choose, Entrée (or E) confirms the lit one, Échap goes back to the first question. A letter typed
  // while a name or a visitor ID is asked goes to the field.
  const asking = check.step === "ask" || check.step === "name" || check.step === "code" || check.step === "not-found";
  /** The check-in's panels are drawn in the hall (also while the register is being asked). */
  const talking = asking || check.step === "creating" || check.step === "finding";
  useEffect(() => {
    if (!asking) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      // The field, the settings and the other panels have their own keys.
      if (target?.closest?.("input, textarea, select, [role=dialog]")) return;
      const state = checkRef.current;
      const typing = state.step === "name" || state.step === "code";
      const last = choicesOf(state).length - 1;
      const key = event.key;
      if (key === "ArrowDown" || key === "ArrowUp") selectChoice(Math.min(last, Math.max(0, selectedRef.current + (key === "ArrowDown" ? 1 : -1))));
      else if (!typing && /^[1-3]$/.test(key)) confirmChoice(Number(key) - 1);
      else if (key === "Enter" || (!typing && key.toLowerCase() === "e")) {
        if (target?.closest?.("button, a")) return; // Entrée on a button is that button's
        confirmChoice(selectedRef.current);
      } else if (key === "Escape" && typing) checkInStep({ type: "back" });
      else {
        // A letter or a digit: into the field, where the browser types it.
        if (typing && key.length === 1) fieldInput.current?.focus({ preventScroll: true });
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  useEffect(
    () => () => {
      window.clearTimeout(noticeTimer.current);
      window.clearTimeout(tipsTimer.current);
      window.clearTimeout(caseTimer.current);
      narrator.current?.stop();
      api.current?.dispose();
      api.current = null;
    },
    [],
  );

  const open = openId ? exhibits.find((e) => e.id === openId) : undefined;
  const question = open ? questions.find((q) => q.restores === open.id) : undefined;
  const about = question ? exhibits.find((e) => e.id === question.about) : undefined;
  const savedCount = souvenirIds.filter((id) => saved.includes(id)).length;
  /** The Jauge de l’Oubli of the security room, as the server last gave it. */
  const oblivion = Math.round(cyberGame.view.meter);
  /** The room the visitor stands in (none in the rotunda or the archives). */
  const here = rooms.find((r) => r.name === areaName && ROOM_WELCOMES[r.slug]);
  /** The narrator is on the description of the exhibit whose card is open: its sentences are shown in the card. */
  const listening = Boolean(open) && voice.kind === "exhibit" && voice.id === open?.id;
  /** Why the voice is not heard, when the sentences only roll as text. */
  const unheard = voice.status === "idle" || voice.voiced ? null : voiceVolume(settings) === 0 ? "muted" : "no-voice";
  const subtitle = listening ? null : voice.sentence;

  /** An object of the quest examined like an exhibit: the bench's microscope, or the locked case and its keypad. */
  const prop = openId === "quest:microscope" ? "microscope" : openId === "quest:keypad" ? "keypad" : openId === "quest:core" ? "core" : null;
  /** An equipment of the Cyber Escape security room. */
  const verrou = openId?.startsWith("verrou:") ? openId.slice("verrou:".length) : null;
  /** A station of the casino: its wheel, Nova, a game's table, the collection case, the golden die. */
  const casinoId = openId?.startsWith("casino:") ? openId.slice("casino:".length) : null;
  const casinoOpen = casinoId && isCasinoObject(casinoId) ? casinoId : null;
  /** A game of the casino played on its table, not on a side panel (the dice, the roulette, the jackpot; the poker on a computer). */
  const atTable = casinoOpen && playsOnTable(casinoOpen, computer) ? casinoOpen : null;
  // While it is played, the keys are the table's (the visit keeps E and Échap) and its controls answer the pointer.
  useEffect(() => {
    if (!atTable) return;
    api.current?.setTable(atTable);
    return () => api.current?.setTable(null);
  }, [atTable]);
  /** A drawer of the archives in the Mur de l'Oubli's room: the museum room whose cards it holds. */
  const archiveSlug = openId?.startsWith("archive:") ? openId.slice("archive:".length) : null;
  const archiveRoom = archiveSlug ? rooms.find((r) => r.slug === archiveSlug) : undefined;
  /** Something covers part of the scene: an exhibit's card, an object of the quest or of the security room, or the plan of the museum. */
  const busy = Boolean(open) || Boolean(prop) || Boolean(verrou) || Boolean(casinoOpen) || Boolean(archiveRoom) || mapOpen;
  /** ... and it is a panel beside the scene (not the words of the core, which are written under it, nor a table played). */
  const beside = busy && !telling && !atTable;
  /** An object is being turned around, with its card beside it. */
  const turning = Boolean(open) || (Boolean(prop) && !telling);
  /** A paper or the journal is on screen. */
  const reading = Boolean(doc) || journal;
  /** An access badge's sequence is playing, or its challenge's screen is shown: the view is not the visitor's. */
  const accessing = access.phase !== "idle";
  const picked = mapRoom ? rooms.find((r) => r.slug === mapRoom) : undefined;
  const pickedUpper = mapRoom ? galleryRoom(mapRoom) : undefined;
  const count = (slug: string, kind: Exhibit["kind"]) => exhibits.filter((e) => e.room === slug && e.kind === kind).length;
  const savedIn = (slug: string) => exhibits.filter((e) => e.room === slug && e.kind === "futur" && saved.includes(e.id)).length;
  const plural = (n: number, one: string, many: string) => `${n}\u00a0${n > 1 ? many : one}`;

  const prompt: { verb: string; label?: string; joiner?: string } | null = !nearby
    ? null
    : nearby.kind === "exhibit"
      ? { verb: "Examiner", label: nearby.title }
      : nearby.kind === "exit"
        ? { verb: nearby.to ? "Passer" : "Sortir", label: nearby.to ? nearby.name : "Retour à la rotonde" }
        : nearby.kind === "portal"
          ? { verb: nearby.name }
          : nearby.kind === "quest" || nearby.kind === "desk"
            ? { verb: nearby.verb, label: nearby.label }
            : nearby.kind === "play"
              ? nearby.slug === "galerie-mur" || nearby.slug === "galerie-table"
                ? { verb: "Ouvrir", label: "La page du jeu" }
                : { verb: "Jouer", label: nearby.game }
              : nearby.kind === "arcade"
                ? { verb: "Jouer ici", label: nearby.name }
                : nearby.kind === "verrou" && nearby.lock === "decor-coffee"
                  ? { verb: coffeePrompt(coffee).verb, label: nearby.name }
                : nearby.kind === "verrou" || nearby.kind === "casino"
                  ? { verb: nearby.verb, label: nearby.name }
                : nearby.kind === "archive"
                  ? { verb: "Ouvrir le tiroir", label: nearby.name }
                : nearby.kind === "access"
                  ? { verb: "Scanner pour entrer", label: nearby.name, joiner: " – " }
                : nearby.kind === "choice"
                  ? { verb: nearby.index < 0 ? "Écrire" : "Choisir", label: nearby.name }
                : nearby.kind === "casino-control"
                  ? { verb: nearby.name }
              : nearby.open
              ? { verb: "Entrer", label: nearby.name }
              : { verb: "Fermée", label: `${nearby.name} · bientôt en 3D` };

  function showTips() {
    setTips(true);
    window.clearTimeout(tipsTimer.current);
    tipsTimer.current = window.setTimeout(() => setTips(false), 14000);
  }

  function changeSettings(next: Settings) {
    setSettings(next);
    saveSettings(next);
    api.current?.setAudio(next);
    api.current?.setSensitivity(next.sensitivity);
    welcomesOn.current = next.welcomes;
    const speaker = narrator.current;
    if (!speaker) return;
    const before = voiceVolume(settings);
    const after = voiceVolume(next);
    speaker.setVolume(after);
    // Sound cut or brought back in the middle of a sentence: it starts again, heard or as a subtitle only.
    if ((before === 0) !== (after === 0) && speaker.state().status === "speaking") {
      speaker.pause();
      speaker.resume();
    }
    if (!next.welcomes && speaker.state().kind === "room") speaker.stop();
  }

  function toggleMute() {
    changeSettings({ ...settings, muted: !settings.muted });
    say(settings.muted ? "Son rétabli" : "Son coupé");
  }

  function toggleMap() {
    if (mapOpen) api.current?.endInspect();
    // The portal that shows the museum is in the rotunda: the hall comes first.
    else if (areaName === RECEPTION.name) say("Le plan du musée se consulte depuis la rotonde, juste après l’accueil.");
    else if (!open) api.current?.openOverview();
  }

  function openHelp() {
    // Before the visit starts, the kind of device is not known yet: the help shows its controls first.
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    setSettingsOpen(false);
    setHelp(true);
  }

  function toggleHud() {
    if (hud) {
      setSettingsOpen(false);
      say(touch ? "Interface masquée" : "Interface masquée · touche H pour la réafficher");
    } else {
      setNotice(null);
      showTips();
    }
    setHud(!hud);
  }

  async function toggleImmersive() {
    if (immersive) {
      setImmersive(false);
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch (error) {
          clientLogger.exception("Musée · Immersion", error, { step: "sortie du plein écran" });
        }
      }
      return;
    }
    // The mode works even where the browser has no full screen for pages (iPhone) or refuses it:
    // the site's header and links are hidden either way.
    setImmersive(true);
    const element = root.current;
    if (!element?.requestFullscreen || !document.fullscreenEnabled) return;
    try {
      await element.requestFullscreen({ navigationUI: "hide" });
    } catch (error) {
      clientLogger.warn("Musée · Immersion", "Plein écran refusé par le navigateur : mode immersif sans plein écran", {
        raison: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /** The right code: the case opens under the visitor's eyes, then the visit resumes. */
  function unlockCase() {
    addQuestStep("case");
    window.clearTimeout(caseTimer.current);
    caseTimer.current = window.setTimeout(() => api.current?.endInspect(), 3200);
  }

  /** After its last line, the core is woken: the chamber plays the restoration, then says so (onQuest). */
  function wakeCore() {
    if (api.current?.restoreMemory()) setRestoring(true);
  }

  /** From the journal or the top bar: the quest starts again here and now, without a reload (quest-restart.ts). */
  function restartQuest() {
    setAskRestart(false);
    restartQuestLive(openId, {
      endInspect: () => api.current?.endInspect(),
      closeQuestPanels: () => {
        window.clearTimeout(caseTimer.current);
        setJournal(false);
        setDoc(null);
        setRestoring(false);
      },
      say,
    });
  }

  function toggleRun() {
    api.current?.setSprint(!running);
    setRunning(!running);
  }

  function slide() {
    if (running) api.current?.slide();
    else say("Pour glisser, activez « Courir » et prenez de l’élan.");
  }

  const button = "flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold hover:bg-white/10 sm:px-3";

  return (
    <div ref={root} data-component="Musée · Immersion" className="fixed inset-0 overflow-clip bg-[#06070d] text-white">
      <div ref={container} className="absolute inset-0" />

      {/* While an exhibit is examined, the edges of the view darken: the object is all that matters. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(3,4,10,0.72)_100%)] transition-opacity duration-700 ${open || (prop && prop !== "core") ? "opacity-100" : "opacity-0"}`}
      />

      {/* The night-vision glasses (the dark corridor behind the exit door): the view turns green, grainy lines,
          dark edges. Nothing moves in it, so it needs nothing for reduced motion. */}
      {phase === "running" && passage?.wearing && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[#39ff6e] mix-blend-multiply" />
          <div className="absolute inset-0 bg-[#0d3a1a] opacity-40 mix-blend-screen" />
          <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.22)_0px,rgba(0,0,0,0.22)_1px,transparent_1px,transparent_3px)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(0,8,2,0.92)_100%)]" />
          <p className="absolute bottom-3 left-1/2 -translate-x-1/2 font-mono text-xs tracking-[0.3em] text-[#b9ffd0]/80">VISION NOCTURNE</p>
        </div>
      )}

      {/* Fade used when walking through a doorway. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-black transition-opacity duration-300 ${dark ? "opacity-100" : "opacity-0"}`}
      />

      {/* The header lets clicks through to the scene, except on its own links and buttons. With the interface
          hidden (H) it disappears; while an exhibit is examined on a computer it stops where the panel begins. */}
      {(hud || phase !== "running") && (
        <header
          className={`pointer-events-none absolute left-0 right-0 top-0 bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-2 sm:px-5 ${
            beside ? "sm:right-[28rem]" : ""
          }`}
        >
          {/* The site's own header: gone in immersive mode. */}
          {!immersive && (
            <div className="flex flex-wrap items-center justify-between gap-x-4">
              <Link href="/" className="pointer-events-auto flex min-h-11 items-center gap-2 font-display font-extrabold">
                <Logo size={28} />
                <span className="max-sm:sr-only">Le Musée qui s’efface</span>
              </Link>
              <nav aria-label="Autres façons de visiter" className="pointer-events-auto flex items-center gap-1">
                <Link href="/salles" className={button}>
                  Visite classique
                </Link>
                <Link href="/billet" className={button}>
                  Votre billet
                </Link>
              </nav>
            </div>
          )}
          {/* Where the visitor is, and the two buttons of the visit. On a phone the place gives its room to the
              examination hint while an exhibit is open. */}
          {phase === "running" && !arcade && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className={`rounded-lg bg-black/55 px-3 py-1.5 text-sm ${busy ? "max-sm:hidden" : ""}`}>
                <span className="font-display font-extrabold">{areaName}</span>
                <span className="text-lavender max-sm:hidden">
                  {" "}
                  · {savedCount} souvenir{savedCount > 1 ? "s" : ""} sauvé{savedCount > 1 ? "s" : ""} sur {souvenirIds.length}
                </span>
                <span className="text-lavender sm:hidden">
                  {" "}
                  · {savedCount}/{souvenirIds.length}
                  <span className="sr-only"> souvenirs sauvés</span>
                </span>
              </p>
              {areaName === CASINO_ROOM && (
                <p className={`flex items-center gap-2 rounded-lg bg-black/55 px-3 py-1.5 text-sm font-semibold ${busy && !atTable ? "max-sm:hidden" : ""}`}>
                  <Jeton className="size-5" />
                  {casinoNow ? `${casinoNow.chips} jeton${casinoNow.chips > 1 ? "s" : ""}` : "Jetons…"}
                  <span className="text-lavender max-sm:hidden"> · jetons virtuels</span>
                </p>
              )}
              {areaName === CYBER_ROOM && (
                <p className={`flex items-center gap-2 rounded-lg bg-black/55 px-3 py-1.5 text-sm ${busy ? "max-sm:hidden" : ""}`}>
                  <span id="jauge-3d" className="font-semibold">
                    Jauge de l’Oubli
                  </span>
                  <span
                    role="meter"
                    aria-labelledby="jauge-3d"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={oblivion}
                    className="block h-2 w-16 overflow-hidden rounded-full bg-white/15 sm:w-24"
                  >
                    <span className="block h-full rounded-full bg-bug transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${oblivion}%` }} />
                  </span>
                  <span className="tabular-nums">{oblivion}&nbsp;%</span>
                </p>
              )}
              {here && !busy && (
                <button
                  type="button"
                  onClick={() => welcome(here.slug)}
                  aria-label={`Réécouter l’accueil de la ${here.name}`}
                  data-track="3D : réécouter l’accueil de la salle"
                  className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-lg bg-black/55 px-3 text-sm font-semibold hover:bg-black/75"
                >
                  <Icon name="lecture" size={16} />
                  <span className="sm:hidden">Accueil</span>
                  <span className="max-sm:hidden">Réécouter l’accueil</span>
                </button>
              )}
              {/* Kept narrow on a phone, so it shares a line with the buttons at 360 px instead of taking its own. */}
              {badge === "worn" && !busy && (
                <p
                  className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm max-sm:gap-1 max-sm:px-1.5 max-sm:text-xs ${
                    gold ? "bg-amber-300 font-semibold text-ink" : levelNote ? "bg-primary font-semibold" : "bg-black/55"
                  }`}
                >
                  <Icon name="valide" size={16} />
                  <span>
                    {gold ? "Carte MVP" : <>Badge<span className="max-sm:sr-only"> visiteur</span></>}
                    {" · "}
                    {levelNote ? (
                      <>
                        <span className="sm:hidden">Niveau{" "}{levelFor(progress.rooms)}</span>
                        <span className="max-sm:hidden">{levelNote}</span>
                      </>
                    ) : (
                      <>Niveau{" "}{levelFor(progress.rooms)}</>
                    )}
                  </span>
                </p>
              )}
              <p role="status" className="sr-only">
                {levelNote}
              </p>
              {returning && badge !== "worn" && areaName === RECEPTION.name && !busy && (
                <button
                  type="button"
                  onClick={skipReception}
                  data-track="3D : passer l’accueil"
                  className="pointer-events-auto flex min-h-11 items-center rounded-lg bg-black/55 px-3 text-sm font-semibold hover:bg-black/75"
                >
                  Passer l’accueil
                </button>
              )}
              <div className="pointer-events-auto ml-auto flex items-center gap-1 rounded-lg bg-black/45">
                {/* The night-vision glasses, once the guard has given them (G on a keyboard). */}
                {passage?.glasses && !busy && !touch && (
                  <button
                    type="button"
                    onClick={() => api.current?.toggleGlasses()}
                    aria-pressed={passage.wearing}
                    data-track={`3D : ${passage.wearing ? "retirer les lunettes" : "mettre les lunettes"}`}
                    className={`${button} ${passage.wearing ? "bg-white text-ink hover:bg-white/85" : ""}`}
                  >
                    Lunettes <kbd className="ml-1 rounded bg-white/15 px-1.5 py-0.5 font-sans text-xs">G</kbd>
                  </button>
                )}
                {/* The journal only exists once something has been found: until then nothing hints at a quest. */}
                {quest.length > 0 && !busy && (
                  <button type="button" onClick={() => setJournal(true)} data-track="3D : carnet" className={button}>
                    Carnet
                  </button>
                )}
                {/* Starts the quest again, after a question; shown only once the quest has begun, like the journal. */}
                {quest.length > 0 && !busy && (
                  <button
                    type="button"
                    onClick={() => setAskRestart(true)}
                    aria-haspopup="dialog"
                    aria-label="Recommencer la quête"
                    data-track="3D : demander à recommencer la quête"
                    className={`${button} max-sm:min-w-11 max-sm:justify-center`}
                  >
                    {/* On a phone the words do not fit beside the other buttons at 360 px: a restart arrow instead. */}
                    <svg aria-hidden="true" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="sm:hidden">
                      <path d="M4 12a8 8 0 1 0 2.6-5.9" />
                      <path d="M4 4v4.5h4.5" />
                    </svg>
                    <span className="max-sm:hidden">Recommencer la quête</span>
                  </button>
                )}
                {/* « Visiter à deux »: invite friends by a link and see each other in the museum. */}
                {!busy && (
                  <button
                    type="button"
                    onClick={() => setVisite((v) => ({ code: v?.code ?? null, open: true }))}
                    aria-haspopup="dialog"
                    aria-label={visiteOn ? `Visite à deux ${visiteOn.code}, ${visiteOn.count} visiteurs` : "Visiter à deux"}
                    data-track="3D : visiter à deux"
                    className={`${button} max-sm:min-w-11 max-sm:justify-center ${visiteOn ? "bg-white/15" : ""}`}
                  >
                    {/* Two people: on a phone the words do not fit beside the other buttons at 360 px. */}
                    <svg aria-hidden="true" viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="sm:hidden">
                      <circle cx="9" cy="8" r="3.2" />
                      <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
                      <circle cx="16.5" cy="9" r="2.6" />
                      <path d="M15.5 14.2c2.6-.3 4.6 1.3 5.1 4.3" />
                    </svg>
                    <span className="max-sm:hidden">{visiteOn ? `À deux · ${visiteOn.count}` : "Visiter à deux"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSettingsOpen(!settingsOpen)}
                  aria-expanded={settingsOpen}
                  data-track="3D : réglages"
                  className={button}
                >
                  Réglages
                  {settings.muted && <span className="ml-1 text-lavender">· son coupé</span>}
                </button>
                <button
                  type="button"
                  onClick={toggleMap}
                  aria-pressed={mapOpen}
                  data-track={`3D : ${mapOpen ? "fermer le plan" : "plan du musée"}`}
                  className={`${button} ${mapOpen ? "bg-white text-ink hover:bg-white/85" : ""}`}
                >
                  Plan
                </button>
                <button
                  type="button"
                  onClick={toggleImmersive}
                  aria-pressed={immersive}
                  data-track={`3D : ${immersive ? "quitter le mode immersif" : "mode immersif"}`}
                  className={`${button} ${immersive ? "bg-white text-ink hover:bg-white/85" : "border border-white/50"}`}
                >
                  {immersive ? (
                    <>
                      Quitter<span className="max-sm:sr-only">&nbsp;le mode immersif</span>
                    </>
                  ) : (
                    "Mode immersif"
                  )}
                </button>
              </div>
            </div>
          )}
          {/* « Visiter à deux »: the list of visitors, below the bar however many lines it takes (360 px: three). */}
          <div ref={setRosterSlot} className="mt-2 flex justify-end empty:hidden" />
        </header>
      )}

      {phase === "running" && !hud && (
        <button
          type="button"
          onClick={toggleHud}
          data-track="3D : afficher l’interface"
          className="absolute right-3 top-2 min-h-11 rounded-lg bg-black/45 px-3 text-sm font-semibold text-white/85 hover:bg-black/70 hover:text-white sm:right-5"
        >
          Afficher l’interface
          {!touch && <kbd className="ml-2 rounded bg-white/15 px-1.5 py-0.5 font-sans text-xs">H</kbd>}
        </button>
      )}

      {phase === "running" && (
        <>
          {(locked || touch) && !busy && !reading && !accessing && (
            <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 ring-2 ring-black/40" />
          )}

          {/* One click on the scene captures the mouse: say so in the middle of the view, where the click goes. */}
          {!touch && !locked && !dragOnly && !busy && !reading && !settingsOpen && !arcade && !accessing && !talking && !mvpScene && (
            <p className="pointer-events-none absolute left-1/2 top-[40%] w-max max-w-[90vw] -translate-x-1/2 rounded-2xl bg-black/70 px-6 py-4 text-center">
              <span className="block font-display text-xl font-extrabold">Cliquez pour explorer</span>
              <span className="mt-1 block text-sm text-lavender">
                La souris dirige le regard · <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">Échap</kbd> la libère
              </span>
            </p>
          )}

          {/* The MVP cutscene's caption (the engine draws the badge turning gold); screen readers hear the status below. */}
          {mvpScene && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2 px-4 text-center max-sm:bottom-6 max-sm:gap-1.5 sm:top-[14%]">
              <p className="rounded-2xl bg-black/75 px-6 py-3 font-display text-2xl font-extrabold tracking-wide text-[#fbe7a1] max-sm:py-2 sm:text-4xl">
                Carte MVP
              </p>
              <p className="rounded-xl bg-black/70 px-4 py-2 font-medium">Vous avez trouvé les Archives Oubliées</p>
              <p className="rounded-lg bg-black/60 px-3 py-1 text-sm text-lavender">
                {touch ? "Touchez l’écran pour passer" : "Échap ou E pour passer"}
              </p>
            </div>
          )}

          {arcade && <ArcadePanel state={arcade} note={arcadeNote} touch={touch} api={api.current} visitMuted={settings.muted} duo={duoInfo && { partners: duoInfo.partners, reason: duoInfo.reason }} />}

          {/* Messages, the hint of what E does, and under them the narrator's subtitle. Beside a card on a
              computer, above it on a phone; on a touch screen, clear of the buttons under the thumbs. */}
          <div
            className={`pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2 px-4 text-center ${
              touch ? "bottom-52" : "bottom-12"
            } ${busy && !atTable ? "max-sm:bottom-[57dvh]" : ""} ${beside ? "sm:right-[28rem]" : ""}`}
          >
            {coffee.cups > 0 && (coffee.energy > 0 || areaName === CYBER_ROOM) && <EnergyMeter energy={coffee.energy} />}
            {snacks.eaten > 0 && (snacks.health > 0 || areaName === CYBER_ROOM) && <HealthMeter health={snacks.health} />}
            <div role="status" className="flex flex-col items-center gap-2">
              {mvpScene && <p className="sr-only">Votre badge devient la carte MVP.</p>}
              {notice && !mvpScene && <p className="rounded-xl bg-[#3a2e14] px-4 py-2 font-medium">{notice}</p>}
              {prompt && !busy && !reading && !arcade && !mvpScene && (
                <p className="rounded-xl bg-black/70 px-4 py-2">
                  {!touch && nearby?.kind !== "door" && <kbd className="mr-2 rounded bg-white/15 px-1.5 py-0.5 font-sans text-sm">E</kbd>}
                  {!touch && nearby?.kind === "door" && nearby.open && <span className="mr-2 text-sm text-lavender">Avancez ou</span>}
                  <strong className="font-semibold">{prompt.verb}</strong>
                  {prompt.label && <span className="text-lavender">{prompt.joiner ?? " · "}{prompt.label}</span>}
                </p>
              )}
              {badge === "held" && nearby?.kind !== "desk" && !busy && !reading && (
                <p className="rounded-xl bg-black/70 px-4 py-2 text-sm">Présentez votre badge au lecteur, sur le comptoir</p>
              )}
              {!touch && dragOnly && !locked && !busy && !prompt && hud && (
                <p className="rounded-xl bg-black/60 px-4 py-2 text-sm text-lavender">
                  Maintenez le clic et faites glisser pour regarder autour de vous
                </p>
              )}
            </div>
            {(check.step === "name" || check.step === "code") && (
              <p className="pointer-events-auto rounded-lg bg-black/75 px-3 py-1.5 text-xs text-lavender">
                Prénom et numéro gardés 12 mois ·{" "}
                <Link href="/confidentialite" target="_blank" className="font-semibold text-white underline underline-offset-2">
                  Confidentialité
                </Link>
              </p>
            )}
            {/* Outside the messages above: a screen reader announces the sentence only when no voice says it. */}
            {subtitle && (
              <div data-voice={voice.kind} className="pointer-events-auto flex max-w-2xl items-center gap-3 rounded-xl bg-black/85 py-1.5 pl-4 pr-1.5 text-left">
                <p aria-live={voice.voiced ? "off" : "polite"} className="leading-snug">
                  {voice.status === "paused" && <span className="text-lavender">En pause · </span>}
                  {voice.kind === "reception" && <span className="text-lavender">Accueil · </span>}
                  {voice.kind === "guard" && <span className="text-lavender">Agent de sécurité · </span>}
                  {voice.kind === "hostess" && <span className="text-lavender">Hôtesse · </span>}
                  {subtitle}
                </p>
                <button
                  type="button"
                  onClick={stopVoice}
                  aria-label="Arrêter la voix"
                  data-track="3D : arrêter la voix"
                  className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-lavender hover:bg-white/10 hover:text-white"
                >
                  Arrêter
                  {!touch && <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-xs text-white">X</kbd>}
                </button>
              </div>
            )}
          </div>

          {/* Reminder of the keys: a few seconds at the start and when the interface comes back, then it fades. */}
          {!touch && hud && !busy && !arcade && !mvpScene && (
            <p
              aria-hidden={!tips}
              className={`pointer-events-none absolute inset-x-0 bottom-3 px-4 text-center text-xs text-lavender transition-opacity duration-700 ${
                tips ? "opacity-100" : "opacity-0"
              }`}
            >
              <span className="inline-block rounded-lg bg-black/60 px-3 py-1.5">
                {[
                  ["Z Q S D", "marcher"],
                  ["Maj", "courir"],
                  ["Espace", "sauter"],
                  ["Ctrl ou C", "glisser"],
                  ["E", "examiner"],
                  ["M", "plan du musée"],
                  ["F", "lampe torche"],
                  ["V", "lumière UV"],
                  ...(passage?.glasses ? [["G", "lunettes de vision nocturne"]] : []),
                  ["P", "mode immersif"],
                  ["H", "interface"],
                  ["N", "son"],
                  ...(quest.length > 0 ? [["J", "carnet"]] : []),
                ].map(([key, action], index) => (
                  <span key={key}>
                    {index > 0 && " · "}
                    <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-white">{key}</kbd> {action}
                  </span>
                ))}
              </span>
            </p>
          )}

          {turning && (
            <p className="pointer-events-none absolute left-3 top-24 max-w-[17rem] rounded-xl bg-black/65 px-4 py-2 text-sm leading-relaxed text-lavender sm:bottom-6 sm:left-5 sm:right-[29.5rem] sm:top-auto sm:max-w-md">
              {touch ? (
                <>Glissez pour tourner autour de l’objet · pincez pour vous approcher</>
              ) : (
                <>
                  Glissez pour tourner autour de l’objet · molette pour vous approcher ·{" "}
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">F</kbd> lampe torche ·{" "}
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">V</kbd> lumière UV ·{" "}
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">Échap</kbd> ou{" "}
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">E</kbd> pour reprendre la visite
                </>
              )}
            </p>
          )}

          {/* On a phone the plan itself says what to do: the little that is left of the view stays free. */}
          {mapOpen && (
            <p className="pointer-events-none absolute bottom-6 left-5 right-[29.5rem] max-w-md rounded-xl bg-black/65 px-4 py-2 text-sm leading-relaxed text-lavender max-sm:hidden">
              {touch ? (
                <>Glissez pour faire tourner la maquette · pincez pour vous approcher · touchez une salle pour la découvrir</>
              ) : (
                <>
                  Glissez pour faire tourner la maquette · molette pour vous approcher · cliquez une salle pour la découvrir ·{" "}
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">Échap</kbd> ou{" "}
                  <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans">M</kbd> pour refermer le portail
                </>
              )}
            </p>
          )}

          {/* On a phone the flashlight keeps its button while an object is examined: some details need it. */}
          {touch && turning && !mvpScene && (
            <button
              type="button"
              onClick={() => api.current?.toggleLight()}
              aria-pressed={lightOn}
              aria-label="Lampe torche"
              data-track={`3D : ${lightOn ? "éteindre la lampe" : "allumer la lampe"}`}
              className={`absolute right-3 top-24 min-h-12 rounded-full border-2 px-4 font-semibold ${
                lightOn ? "border-white bg-white text-ink" : "border-white/80 bg-black/50"
              }`}
            >
              Lampe
            </button>
          )}

          {touch && !busy && !reading && !arcade && !mvpScene && (
            <>
              <Joystick onMove={(x, y) => api.current?.setMove(x, y)} />
              <button
                type="button"
                onClick={toggleRun}
                aria-pressed={running}
                data-track={`3D : ${running ? "marcher" : "courir"}`}
                className={`absolute bottom-6 left-[9.25rem] min-h-12 rounded-full border-2 px-4 font-semibold ${
                  running ? "border-white bg-white text-ink" : "border-white/50 bg-black/40"
                }`}
              >
                Courir
              </button>
              <button
                type="button"
                onClick={slide}
                data-track="3D : glisser"
                className={`absolute bottom-6 right-5 min-h-12 rounded-full border-2 px-4 font-semibold ${
                  running ? "border-white/80 bg-black/50" : "border-white/35 bg-black/30 text-white/75"
                }`}
              >
                Glisser
              </button>
              <button
                type="button"
                onClick={() => api.current?.jump()}
                data-track="3D : sauter"
                className="absolute bottom-[5.25rem] right-5 min-h-12 rounded-full border-2 border-white/80 bg-black/50 px-4 font-semibold"
              >
                Sauter
              </button>
              <button
                type="button"
                onClick={() => api.current?.toggleLight()}
                aria-pressed={lightOn}
                aria-label="Lampe torche"
                data-track={`3D : ${lightOn ? "éteindre la lampe" : "allumer la lampe"}`}
                className={`absolute bottom-[9rem] right-5 min-h-12 rounded-full border-2 px-4 font-semibold ${
                  lightOn ? "border-white bg-white text-ink" : "border-white/80 bg-black/50"
                }`}
              >
                Lampe
              </button>
              {passage?.glasses && (
                <button
                  type="button"
                  onClick={() => api.current?.toggleGlasses()}
                  aria-pressed={passage.wearing}
                  aria-label="Lunettes de vision nocturne"
                  data-track={`3D : ${passage.wearing ? "retirer les lunettes" : "mettre les lunettes"}`}
                  className={`absolute bottom-[12.75rem] right-5 min-h-12 rounded-full border-2 px-4 font-semibold ${
                    passage.wearing ? "border-white bg-white text-ink" : "border-white/80 bg-black/50"
                  }`}
                >
                  Lunettes
                </button>
              )}
              {/* Beside « Sauter », within reach of the same thumb; the long hint stays in the middle of the screen. */}
              {prompt && nearby && (nearby.kind !== "door" || nearby.open) && (
                <button
                  type="button"
                  onClick={() => api.current?.interact()}
                  data-track={`3D : ${prompt.verb}`}
                  className="absolute bottom-[5.25rem] right-[6.75rem] min-h-12 rounded-full bg-primary px-5 text-lg max-sm:px-4 font-semibold shadow-lg"
                >
                  {/* Short words here, so the button stays clear of the joystick; the hint above says it in full. */}
                  {nearby.kind === "portal" ? "Explorer" : nearby.kind === "desk" ? (nearby.id === "pocket" ? "Prendre" : "Présenter") : nearby.kind === "arcade" ? "Jouer" : nearby.kind === "access" ? "Scanner" : prompt.verb}
                </button>
              )}
            </>
          )}
        </>
      )}

      <AccessScreen phase={access.phase} badge={access.badge} onSkip={() => api.current?.accessSkip()} onBack={() => api.current?.accessBack()} />

      {open && (
        <aside
          ref={panel}
          key={open.id}
          aria-label={open.title}
          className="panel-in absolute bottom-0 right-0 max-h-[56dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
        >
          <button
            type="button"
            onClick={() => api.current?.endInspect()}
            data-track="3D : reprendre la visite"
            className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            <span aria-hidden="true">← </span>Reprendre la visite
          </button>
          <Ecoute
            status={listening ? voice.status : "idle"}
            sentence={listening ? voice.sentence : null}
            silent={listening ? unheard : null}
            onPlay={() =>
              narrator.current?.speak({
                id: open.id,
                kind: "exhibit",
                sentences: exhibitNarration(open, { saved: saved.includes(open.id), question }),
              })
            }
            onPause={() => narrator.current?.pause()}
            onResume={() => narrator.current?.resume()}
            onStop={stopVoice}
          />
          {open.kind === "futur" && question && about ? (
            <SouvenirCard
              exhibit={open}
              question={question}
              aboutTitle={about.title}
              reviewHint={`Indice : la réponse se trouve dans la vitrine « ${about.title} », dans cette salle.`}
            />
          ) : (
            <ExhibitCard exhibit={open} />
          )}
          {ASSET_CREDITS[open.id] && (
            <p className="mt-4 border-t border-ink/15 pt-3 text-xs text-ink/75">
              <span className="font-semibold">Dans la vitrine.</span> {ASSET_CREDITS[open.id]}
            </p>
          )}
        </aside>
      )}

      {prop === "microscope" && (
        <aside
          ref={panel}
          aria-label="Microscope de l’atelier"
          className="panel-in absolute bottom-0 right-0 max-h-[56dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
        >
          <button
            type="button"
            onClick={() => api.current?.endInspect()}
            data-track="3D : reprendre la visite"
            className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            <span aria-hidden="true">← </span>Reprendre la visite
          </button>
          <p className="text-sm font-semibold text-primary">Atelier de conservation · hors collection</p>
          <h2 className="mt-1 font-display text-3xl font-extrabold">Microscope de l’atelier</h2>
          <p className="mt-3 leading-relaxed">
            Cet instrument n’est pas une pièce du musée&nbsp;: c’est un poste de travail, laissé là par l’équipe qui prend soin des
            collections. Vous pouvez en faire le tour.
          </p>
          {quest.includes("pin") && (
            <p role="status" className="mt-4 rounded-xl bg-surface px-4 py-3 font-semibold">
              Vous avez remarqué quatre chiffres gravés sur le socle. Ils sont notés dans votre carnet.
            </p>
          )}
          <p className="mt-4 border-t border-ink/15 pt-3 text-xs text-ink/75">
            <span className="font-semibold">Sur l’établi.</span> {ASSET_CREDITS["societe-f1"]} L’établi, la lampe et la plaque gravée sont des
            maquettes de l’équipe, imaginées pour le jeu.
          </p>
        </aside>
      )}

      {prop === "keypad" && (
        <aside
          ref={panel}
          aria-label="Vitrine verrouillée"
          className="panel-in absolute bottom-0 right-0 max-h-[80dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
        >
          <button
            type="button"
            onClick={() => api.current?.endInspect()}
            data-track="3D : reprendre la visite"
            className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            <span aria-hidden="true">← </span>Reprendre la visite
          </button>
          <Digicode onUnlock={unlockCase} onSound={(name) => api.current?.questSound(name)} />
        </aside>
      )}

      {archiveRoom && (
        <ArchivePanel
          ref={panel}
          key={archiveRoom.slug}
          roomName={archiveRoom.name}
          cards={archiveDrawer(exhibits, archiveRoom.slug, saved)}
          onClose={() => api.current?.endInspect()}
        />
      )}
      {atTable === "des" ? (
        <DiceTableBar
          casino={casino}
          api={api.current}
          touch={touch}
          landed={tableLanded}
          bindRoomControls={(handler) => {
            tableControl.current = handler;
          }}
        />
      ) : atTable === "roulette" ? (
        <RouletteTableBar
          casino={casino}
          api={api.current}
          touch={touch}
          cards={tableCards}
          rooms={tableRooms}
          landed={rouletteLanded}
          bindRoomControls={(handler) => {
            tableControl.current = handler;
          }}
          holdView={setHeldView}
        />
      ) : atTable === "jackpot" ? (
        <JackpotTableBar
          casino={casino}
          api={api.current}
          touch={touch}
          cards={tableCards}
          rooms={tableRooms}
          landed={jackpotLanded}
          bindRoomControls={(handler) => {
            tableControl.current = handler;
          }}
          holdView={setHeldView}
        />
      ) : atTable === "poker" ? (
        <PokerTableBar
          casino={casino}
          api={api.current}
          touch={touch}
          landed={pokerLanded}
          bindRoomControls={(handler) => {
            tableControl.current = handler;
          }}
          bindDrops={(handler) => {
            tableDrop.current = handler;
          }}
          holdView={setHeldView}
        />
      ) : (
        casinoOpen && <CasinoPanel ref={panel} casino={casino} what={casinoOpen} cards={tableCards} rooms={tableRooms} onLeave={() => api.current?.endInspect()} />
      )}

      {phase === "running" && casinoGuide && areaName === CASINO_ROOM && !busy && casinoNow && (
        <aside aria-label="Comment jouer au casino" className="panel-in absolute bottom-28 left-4 right-4 max-h-[50dvh] overflow-y-auto rounded-2xl bg-night/95 p-4 text-white shadow-2xl sm:right-auto sm:max-w-sm">
          <p className="font-display text-xl font-extrabold">Bienvenue au Casino des Souvenirs</p>
          <p className="mt-1 text-sm text-lavender">
            Approchez-vous d’une borne&nbsp;: elle s’allume. Appuyez sur E pour jouer. Échap libère la souris pour cliquer.
          </p>
          <div className="mt-3">
            <HowToPlay casino={casino} open />
          </div>
          <button
            type="button"
            onClick={() => {
              setCasinoGuide(false);
              void casino.play({ type: "guide" });
            }}
            data-track="3D : casino, comment jouer lu"
            className="mt-3 min-h-11 rounded-xl bg-warning px-4 font-bold text-ink hover:bg-white"
          >
            J’ai compris
          </button>
        </aside>
      )}

      {verrou && <CyberPanel ref={panel} lock={verrou} souvenirs={souvenirIds.length} onLeave={() => api.current?.endInspect()} onLeaveRoom={() => api.current?.leave()} />}

      {prop === "core" && telling && (
        <Noyau ref={panel} touch={touch} restoring={restoring} onRestore={wakeCore} onLeave={() => api.current?.endInspect()} />
      )}

      {prop === "core" && !telling && (
        <aside
          ref={panel}
          aria-label={LAST_MEMORY.title}
          className="panel-in absolute bottom-0 right-0 max-h-[56dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
        >
          <button
            type="button"
            onClick={() => api.current?.endInspect()}
            data-track="3D : reprendre la visite"
            className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            <span aria-hidden="true">← </span>Reprendre la visite
          </button>
          <p className="text-sm font-semibold text-primary">Les Archives Oubliées · au cœur du Noyau de Mémoire</p>
          <h2 className="mt-1 font-display text-3xl font-extrabold">
            {LAST_MEMORY.title} <span className="whitespace-nowrap tabular-nums">— {LAST_MEMORY.year}</span>
          </h2>
          <p className="mt-2 inline-block rounded-lg bg-[#eef0ff] px-3 py-1 text-sm font-semibold text-[#3730a3]">{LAST_MEMORY.label}</p>
          {LAST_MEMORY.lines.map((line) => (
            <p key={line} className="mt-3 leading-relaxed">
              {line}
            </p>
          ))}
          <p role="status" className="mt-4 rounded-xl bg-surface px-4 py-3 font-semibold">
            Vous avez restauré ce souvenir. Il figure maintenant sur votre billet.
          </p>
          <p className="mt-3">
            <Link href="/billet" className="inline-flex min-h-11 items-center font-semibold text-primary-700 underline underline-offset-4">
              Voir votre billet
            </Link>
          </p>
          <p className="mt-4 border-t border-ink/15 pt-3 text-xs text-ink/75">
            <span className="font-semibold">Dans les Archives.</span> Cette salle, le Noyau et ce souvenir sont imaginés par l’équipe
            pour le jeu&nbsp;: rien de tout cela n’est un fait. Les fragments de verre portent, eux, les titres de vraies réussites
            exposées dans le musée.
          </p>
        </aside>
      )}

      {mapOpen && (
        <aside
          ref={panel}
          aria-label="Plan du musée"
          className="panel-in absolute bottom-0 right-0 max-h-[56dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 text-ink shadow-2xl sm:top-0 sm:max-h-none sm:max-w-md sm:rounded-none sm:p-6"
        >
          <button
            type="button"
            onClick={() => api.current?.endInspect()}
            data-track="3D : fermer le plan"
            className="mb-4 min-h-11 rounded-xl border-2 border-ink px-4 font-semibold hover:bg-surface"
          >
            <span aria-hidden="true">← </span>Refermer le portail
          </button>
          <div role="group" aria-label="Étage de la maquette" className="mb-5 grid grid-cols-2 gap-2">
            {(["bas", "haut"] as const).map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={mapLevel === level}
                onClick={() => api.current?.setMapFloor(level)}
                data-track={`3D : plan, étage · ${FLOORS[level].label}`}
                className={`min-h-12 rounded-xl border-2 px-3 text-left font-semibold leading-tight ${
                  mapLevel === level ? "border-primary bg-primary text-white" : "border-ink/15 hover:border-ink hover:bg-surface"
                }`}
              >
                {FLOORS[level].label}
                <span className={`block text-xs font-normal ${mapLevel === level ? "text-white/85" : "text-ink/75"}`}>
                  {level === "bas" ? plural(rooms.length, "salle", "salles") : plural(GALLERY_ROOMS.length, "salle de jeu", "salles de jeu")}
                </span>
              </button>
            ))}
          </div>
          {pickedUpper ? (
            <>
              <p className="text-sm font-semibold text-primary">Galerie haute · {pickedUpper.game}</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold">{pickedUpper.name}</h2>
              <p className="mt-3 leading-relaxed">{UPPER_INTROS[pickedUpper.slug]}</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => api.current?.enterRoom(pickedUpper.slug)}
                  data-track={`3D : plan, entrer · ${pickedUpper.name}`}
                  className="min-h-12 rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700"
                >
                  Entrer dans la salle
                </button>
                <button
                  type="button"
                  onClick={() => api.current?.pickRoom(null)}
                  data-track="3D : plan, toute la galerie"
                  className="min-h-12 rounded-xl border-2 border-ink px-5 font-semibold hover:bg-surface"
                >
                  Voir toute la galerie
                </button>
              </div>
            </>
          ) : mapLevel === "haut" ? (
            <>
              <h2 className="font-display text-3xl font-extrabold">La Galerie haute</h2>
              <p className="mt-3 leading-relaxed">
                Au-dessus de la rotonde, le balcon mène aux salles des jeux du musée. Choisissez-en une pour la découvrir et y
                entrer.
              </p>
              <ul className="mt-5 space-y-2">
                {GALLERY_ROOMS.map((room) => (
                  <li key={room.slug}>
                    <button
                      type="button"
                      onClick={() => api.current?.pickRoom(room.slug)}
                      data-track={`3D : plan · ${room.name}`}
                      className="flex min-h-14 w-full flex-col justify-center rounded-xl border-2 border-ink/15 px-4 py-2 text-left hover:border-ink hover:bg-surface"
                    >
                      <span className="font-display text-lg font-extrabold">{room.name}</span>
                      <span className="text-sm text-ink/75">{room.game}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : picked ? (
            <>
              <p className="text-sm font-semibold text-primary">Le musée en miniature</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold">{picked.name}</h2>
              <p className="mt-3 leading-relaxed">{picked.intro}</p>
              <p className="mt-3 text-sm font-semibold">
                {plural(count(picked.slug, "reel"), "réussite réelle", "réussites réelles")} ·{" "}
                {plural(count(picked.slug, "futur"), "souvenir du futur", "souvenirs du futur")}, dont {savedIn(picked.slug)}{" "}
                déjà sauvé{savedIn(picked.slug) > 1 ? "s" : ""}
              </p>
              <h3 className="mt-5 font-display text-lg font-extrabold">Ce qui vous attend dans cette salle</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {exhibits
                  .filter((e) => e.room === picked.slug)
                  .sort((a, b) => a.year - b.year)
                  .map((e) => (
                    <li key={e.id} className="flex gap-3">
                      <span className="w-10 shrink-0 font-semibold tabular-nums">{e.year}</span>
                      <span>
                        {e.title}
                        {e.kind === "futur" && <span className="block text-xs font-semibold text-primary">Souvenir du futur — imaginé</span>}
                      </span>
                    </li>
                  ))}
              </ul>
              <div className="mt-6 flex flex-wrap gap-2">
                {picked.open ? (
                  <button
                    type="button"
                    onClick={() => api.current?.enterRoom(picked.slug)}
                    data-track={`3D : plan, entrer · ${picked.name}`}
                    className="min-h-12 rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700"
                  >
                    Entrer dans la salle
                  </button>
                ) : (
                  <Link href={`/salles/${picked.slug}`} className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-semibold text-white hover:bg-primary-700">
                    Bientôt en 3D · voir la visite classique
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => api.current?.pickRoom(null)}
                  data-track="3D : plan, tout le musée"
                  className="min-h-12 rounded-xl border-2 border-ink px-5 font-semibold hover:bg-surface"
                >
                  Voir tout le musée
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-3xl font-extrabold">Le musée en miniature</h2>
              <p className="mt-3 leading-relaxed">
                Voici tout le musée, tel qu’il est construit&nbsp;: la rotonde où vous vous trouvez et ses{" "}
                {plural(rooms.length, "salle", "salles")}. Faites glisser la maquette pour la tourner, puis choisissez une salle
                pour la découvrir et y entrer. Le levier doré, au bord de la maquette, mène à la Galerie haute.
              </p>
              <ul className="mt-5 space-y-2">
                {rooms.map((room) => (
                  <li key={room.slug}>
                    <button
                      type="button"
                      onClick={() => api.current?.pickRoom(room.slug)}
                      data-track={`3D : plan · ${room.name}`}
                      className="flex min-h-14 w-full flex-col justify-center rounded-xl border-2 border-ink/15 px-4 py-2 text-left hover:border-ink hover:bg-surface"
                    >
                      <span className="font-display text-lg font-extrabold">{room.name}</span>
                      <span className="text-sm text-ink/75">
                        {plural(count(room.slug, "reel"), "réussite réelle", "réussites réelles")} · souvenirs sauvés&nbsp;:{" "}
                        {savedIn(room.slug)} sur {count(room.slug, "futur")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      )}

      {/* The check-in for the keyboard and screen readers: its choices as buttons, the field, and the lit choice. */}
      {phase === "running" && asking && (
        <div className="sr-only">
          <p aria-live="polite">
            {choicesOf(check).length > 0 &&
              `Choix ${selected + 1} sur ${choicesOf(check).length} : ${choicesOf(check)[selected]?.label ?? ""}`}
          </p>
          {(check.step === "name" || check.step === "code") && (
            <>
              <label htmlFor="accueil-champ">{check.step === "name" ? NAME_LABEL : CODE_LABEL}</label>
              <input
                id="accueil-champ"
                ref={fieldInput}
                value={check.value}
                onChange={(event) => checkInStep({ type: "type", value: event.target.value })}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    checkInStep({ type: "submit" });
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    checkInStep({ type: "back" });
                  }
                }}
                autoComplete="off"
                autoCapitalize={check.step === "name" ? "words" : "characters"}
                spellCheck={false}
                maxLength={check.step === "name" ? NAME_MAX : 14}
                enterKeyHint="done"
                aria-invalid={check.error ? true : undefined}
                aria-describedby="accueil-note"
              />
              <p id="accueil-note">{check.error ?? KEPT}</p>
            </>
          )}
          <ul>
            {choicesOf(check).map((choice, index) => (
              <li key={choice.id}>
                <button type="button" onClick={() => confirmChoice(index)} onFocus={() => selectChoice(index)}>
                  {choice.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {phase === "running" && hud && settingsOpen && (
        <Reglages
          visitor={profile}
          progress={{ level: levelFor(progress.rooms), rooms: progress.rooms.length, mvp: progress.mvp }}
          onDeleteProfile={deleteProfile}
          settings={settings}
          touch={touch}
          onChange={changeSettings}
          onClose={() => setSettingsOpen(false)}
          onHelp={openHelp}
          className={`absolute right-3 max-h-[calc(100dvh-7.5rem)] sm:right-5 ${immersive ? "top-14" : "top-[6.5rem]"} ${
            beside ? "sm:right-[29.25rem]" : ""
          }`}
        />
      )}

      {phase === "running" && journal && !doc && (
        <Carnet
          steps={quest}
          touch={touch}
          onRead={setDoc}
          onClose={() => setJournal(false)}
          onReset={restartQuest}
        />
      )}
      {phase === "running" && askRestart && <RecommencerQuete onConfirm={restartQuest} onCancel={() => setAskRestart(false)} />}
      {phase === "running" && duoInfo?.invitation && <InvitationDuo name={duoInfo.invitation.name} onAccept={() => answerDuo(true)} onRefuse={() => answerDuo(false)} />}
      {phase === "running" && visite && api.current && (
        <Suspense fallback={null}>
          <VisiteADeux
            api={api.current}
            linkCode={visite.code}
            open={visite.open}
            defaultName={profile?.name ?? ""}
            debug={debugRef.current}
            rosterSlot={rosterSlot}
            onOpen={(open) => setVisite((v) => (v ? { ...v, open } : v))}
            onStatus={(status) => {
              setVisiteOn(status);
              if (!status) setVisite(null);
            }}
            onDuoLink={setDuoLink}
          />
        </Suspense>
      )}
      {phase === "running" && doc && <Feuillet id={doc} touch={touch} onClose={() => setDoc(null)} />}

      {/* The entrance: one door to push. How to move is in « Aide et commandes ». */}
      {phase !== "running" && (
        <div className="absolute inset-0 flex items-center justify-center overflow-y-auto bg-[#06070d]/92 px-4 py-24">
          {/* A doorway of light behind the words: the hall is on the other side. */}
          {phase !== "error" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[min(34rem,76dvh)] w-[min(23rem,82vw)] -translate-x-1/2 -translate-y-1/2 rounded-t-full border border-[#b4975a]/45 bg-[linear-gradient(to_top,rgba(197,138,82,0.3),rgba(79,70,229,0.16)_45%,transparent_88%)]"
            />
          )}
          <div className="relative w-full max-w-md text-center">
            {phase === "error" ? (
              <>
                <h1 className="font-display text-4xl font-extrabold">La visite immersive ne peut pas démarrer ici</h1>
                <p className="mt-3 text-lg text-lavender">
                  Cet appareil ou ce navigateur n’affiche pas la 3D. Tout le musée reste accessible en visite classique.
                </p>
                <p className="mt-3">
                  <Link href="/table" data-track="3D : casino en mode simple" className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
                    Jouer au Casino des Souvenirs en mode simple
                  </Link>
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold uppercase tracking-[0.22em] text-glow">Visite immersive</p>
                <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight sm:text-5xl">Le Musée qui s’efface</h1>
                <p className="mx-auto mt-4 max-w-xs text-lg text-lavender">
                  L’accueil vous attend derrière la porte, puis la rotonde et ses {rooms.length} salles.
                </p>
              </>
            )}
            <div className="mt-8 flex flex-col items-center gap-3">
              {phase !== "error" && (
                <>
                  <button
                    type="button"
                    onClick={start}
                    disabled={phase === "loading"}
                    data-track="Entrer dans le musée (3D)"
                    className="min-h-14 w-full max-w-xs rounded-xl bg-primary px-6 text-lg font-semibold shadow-lg hover:bg-primary-700 disabled:opacity-70"
                  >
                    {phase === "loading" ? "Ouverture des portes…" : "Entrer dans le musée"}
                  </button>
                  <button
                    type="button"
                    onClick={openHelp}
                    data-track="3D : aide et commandes (entrée)"
                    className="min-h-12 w-full max-w-xs rounded-xl border-2 border-white/40 px-6 font-semibold hover:bg-white/10"
                  >
                    Aide et commandes
                  </button>
                </>
              )}
              <Link href="/salles" className="inline-flex min-h-11 items-center font-semibold text-glow underline underline-offset-4">
                Préférer la visite classique
              </Link>
            </div>
          </div>
        </div>
      )}

      {help && <Aide touch={touch} onClose={() => setHelp(false)} />}
    </div>
  );
}

/** Thumb stick for phones: reports the walking direction (x = sideways, y = forward). */
function Joystick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const knob = useRef<HTMLDivElement>(null);
  const origin = useRef<{ id: number; x: number; y: number } | null>(null);

  function set(x: number, y: number) {
    onMove(x, y);
    if (knob.current) knob.current.style.transform = `translate(${x * 34}px, ${-y * 34}px)`;
  }

  return (
    <div
      role="group"
      aria-label="Manette de déplacement"
      className="absolute bottom-6 left-5 flex size-28 touch-none items-center justify-center rounded-full border-2 border-white/40 bg-black/40"
      onPointerDown={(event) => {
        origin.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = origin.current;
        if (!start || start.id !== event.pointerId) return;
        const dx = (event.clientX - start.x) / 40;
        const dy = (event.clientY - start.y) / 40;
        const length = Math.max(1, Math.hypot(dx, dy));
        set(dx / length, -dy / length);
      }}
      onPointerUp={() => {
        origin.current = null;
        set(0, 0);
      }}
      onPointerCancel={() => {
        origin.current = null;
        set(0, 0);
      }}
    >
      <div ref={knob} className="size-12 rounded-full bg-white/85" />
    </div>
  );
}
