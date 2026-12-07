// The immersive museum's engine: renderer, first-person camera, walking,
// running and sliding, collisions, doorway transitions, "what am I looking
// at", and the close examination of an exhibit (the camera travels to the
// object and can turn around it). The same camera work shows the miniature
// museum when the portal is opened. The floor has a height (the podium and its
// stairs), which the visitor's feet follow. It also tells the sound engine what
// happens. It knows nothing about React: the page gives it callbacks and reads
// its small API.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createDust } from "./dust";
import { createFlashlight, type LightMode } from "./flashlight";
import { createViewmodel, type Viewmodel } from "./viewmodel";
import { BADGE, buildBadgeCard, createWornBadge, findCard, goldOverlay, printBadges, type GoldOverlay } from "./badge";
import { mvpFrame } from "./mvp-cutscene";
import type { BadgeFace } from "./badge-face";
import { ARCHIVE } from "./archive-plan";
import { buildArchives, type Archives } from "./archives";
import { galleryRoom, upstairs } from "./gallery-plan";
import { FLOOR_SWITCH, type MiniFloor, floorOf } from "./miniature-floors";
import { buildGalleryRoom } from "./gallery-rooms";
import { emptyView, type CasinoView } from "../_lib/casino";
import type { DiceControlId, DiceTableCommand, TableGame } from "../_lib/casino-tables";
import type { RouletteControlId, RouletteTableCommand } from "../_lib/casino-roulette";
import type { JackpotControlId, JackpotTableCommand } from "../_lib/casino-jackpot";
import { pokerDragEnd, type PokerPiece, type PokerTableCommand, type PokerTargetId } from "../_lib/casino-poker";
import type { PokerCall } from "../../(app)/table/_lib/games/poker";
import { tableKeyOwner } from "./table-mode";
import { fieldFov, toFieldX, type ArcadeEvent, type ArcadeState } from "./mur-3d";
import { standSlot } from "../_lib/visite";
import type { DuoChannel } from "../_lib/duo/duo-link";
import { newHeader } from "../_lib/duo/duo-match";
import type { DuoPost } from "../_lib/duo/duo-rules";
import { currentPrefs } from "../../(app)/mur/_lib/prefs";
import { FIELD } from "../../(app)/mur/_lib/wall";
import type { IconName } from "@/content/museum";
import { JUMP, SLIDE, SPRINT, WALK, canStepOnto, jump, newBody, newSlide, startSlide, stepBody, stepSlide, stopSlide } from "./motion";
import { PASSAGE, inPassage, passageGloom } from "./passage";
import { MUR_PLAY_SOUND, PASSAGE_SOUND, SOC_RACKS_VOICE } from "./soundscape";
import {
  BREW_SECONDS,
  eatSnack,
  newCoffee,
  newSnacks,
  pressCoffee,
  slideReach,
  speedFactor,
  tickCoffee,
  tickSnacks,
  type Coffee,
  type Snacks,
} from "../../cyber-escape/_lib/room-life";
import { buildReception, type Reception } from "./reception";
import { DIALOGUE, RECEPTION, atReceptionDoors, hostGreets } from "./reception-plan";
import type { DialogueView } from "./dialogue";
import type { MouthShape } from "../_lib/recorded-voice";
import type { Gesture } from "./receptionist";
import type { Guard } from "./guard";
import type { Hostess } from "./hostess";
import type { HostessLineKey, HostessRoom } from "../_lib/hostess-lines";
import { drinkHandedCup, type Request as GuardRequest } from "./guard-plan";
import { closeGate, gateArrows, gateBlocks, gateNote, newSnackGate, takeGateItem, type GateItem, type GateNote, type SnackGate } from "./snack-gate";
import type { GuardLine } from "../_lib/guard-lines";
import { buildCouloir, type Couloir } from "./couloir";
import {
  COULOIR,
  newPassage,
  passageTarget,
  takeGlasses,
  takeKey,
  toggleGlasses as switchGlasses,
  tryHatchBelow,
  type Passage,
  type PassageNote,
} from "./couloir-plan";
import type { QuestItem, QuestSubject } from "./quest-world";
import { createSound, type AudioSettings, type SoundProbe } from "./sound";
import { surfaceOf } from "./soundscape";
import {
  buildRoom,
  buildRotunda,
  collide,
  setRestored,
  type Area,
  type Exhibit3D,
  type RoomInfo,
  type Station,
  type Target,
} from "./world";

import {
  accessBack,
  accessBadge,
  accessFade,
  accessScan,
  accessScreenLight,
  accessShot,
  accessSkip,
  accessStep,
  curve,
  idleAccess,
  type AccessBadgeId,
  type AccessPhase,
  type AccessPose,
  type AccessState,
} from "./access-badges";

export type { DialogueView, Exhibit3D, RoomInfo, Target };

export type MuseumContent = {
  rooms: RoomInfo[];
  /** The exhibits of every room; each room is built the first time the visitor enters it. */
  exhibits: (Exhibit3D & { icon?: IconName })[];
};

export type MuseumEvents = {
  /** The visitor has entered an area: its name, and its id (a room's slug, "rotonde", "accueil", "archives"…). */
  onArea(name: string, id: string): void;
  onNearby(target: Target | null): void;
  /** An access badge of the reception desk has been scanned: each step of the way to its challenge and back. */
  onAccess(phase: AccessPhase, badge: AccessBadgeId | null): void;
  /** An exhibit is being examined (its id), or the examination has just ended (null). */
  onInspect(id: string | null): void;
  /** The portal has been opened (the miniature museum is shown) or closed. */
  onOverview(open: boolean): void;
  /** A room has been chosen on the miniature museum, or the choice has been cleared (null). */
  onRoomPick(slug: string | null): void;
  /** The miniature museum now shows its ground floor or the « Galerie haute » (the lever, or the plan's switch). */
  onMapFloor(floor: MiniFloor): void;
  /** The visitor tried a door that does not lead anywhere yet. */
  onClosedDoor(name: string): void;
  /** « Jouer » on a console of the « Galerie haute »: the page opens the game. */
  onPlay(target: Extract<Target, { kind: "play" }>): void;
  /**
   * « Le Mur de l'Oubli » on the wall of its room: the game's state after something happened (null: the visitor
   * has stepped back from the wall), and what happened, for sounds, messages and the souvenirs it gives back.
   */
  onArcade(state: ArcadeState | null, events: ArcadeEvent[]): void;
  /** The flashlight has been switched: white light, ultraviolet light, or off. */
  onLight(mode: LightMode): void;
  /** The secret quest: an object has reached the visitor's hand, or the engraved code has been seen. */
  onQuest(event: QuestEvent): void;
  /**
   * In the hall, in the order of the welcome: the visitor has come up to the desk ("greet"), has taken
   * their badge out ("taken"), holds it out to the reader ("presented"), the reader has recognised it
   * ("read"), it hangs around their neck ("worn").
   * "locked": they have walked up to the doors before their badge was read.
   */
  onReception(event: ReceptionEvent): void;
  onLock(locked: boolean): void;
  /** The browser refuses to capture the mouse: the visitor must hold the button and drag to look around. */
  onLockRefused(): void;
  onFade(dark: boolean): void;
  /** A choice of the check-in has been clicked or tapped (its index in the view shown; -1: the field). */
  onChoice(index: number): void;
  /** The crosshair or the mouse is over a choice of the check-in. */
  onChoiceHover(index: number): void;
  /** The coffee machine of the security room changed (a cup started, is ready, was drunk) or the energy moved by a point. */
  onCoffee?(coffee: Coffee, drank: boolean): void;
  /** A snack of the security room was eaten (`ate`), or the health it gives moved by a point. */
  onSnacks?(snacks: Snacks, ate: boolean): void;
  /** The guard of the security room starts one of his lines: the page has the narrator say it. */
  onGuardLine?(line: GuardLine): void;
  /** The hostess of a games' room (the Mur hall, the casino) starts one of her lines: the page has the narrator say it. */
  onHostessLine?(room: HostessRoom, line: HostessLineKey): void;
  /**
   * The passage behind the security room's exit door changed (the glasses, the key, the hatch), or the visitor went
   * into the dark corridor or out of it; `note`: what to tell them, if anything (couloir-plan.ts, PASSAGE_NOTES).
   */
  onPassage?(view: { passage: Passage; inCorridor: boolean }, note: PassageNote | null): void;
  /** The security room waits for the visitor's coffee and snack (snack-gate.ts): what they tried is held back. */
  onGate?(note: GateNote): void;
  /** The MVP cutscene is over (played to its end or skipped): the badge is worn gold, the visitor can move again. */
  onMvpDone?(): void;
  /** At a table of the casino (setTable): a control of that table was clicked or tapped (its id, e.g. "x10", "p2"). */
  onTableControl(game: TableGame, control: string): void;
  /**
   * The pieces of a table have landed: the dice (a throw played out, or stopped), the roulette's ball (a spin played
   * out, or stopped) or the jackpot's reels (a pull played out, or stopped). Can be called during `diceTable`,
   * `rouletteTable` or `jackpotTable` itself.
   */
  onTableLanded(game: TableGame): void;
  /**
   * At the poker table (a computer): a piece moved by hand has been put down, the card or the bet chips, on a zone of
   * the felt (`zone`) or elsewhere (null). Told only when the button is let go after a real move (pokerDragEnd): a
   * short click, the pointer taken back or lost, the canvas or the window left put the piece back and tell nothing.
   */
  onTableDrop?(game: "poker", piece: PokerPiece, zone: PokerCall | null): void;
};

export type QuestEvent =
  | { type: "collect"; item: QuestItem }
  | { type: "found"; what: "pin" }
  /** The wall panel has been pushed, or the reader has accepted the card. */
  | { type: "open"; what: "stairs" | "door" }
  /** The armoured door was tried without a card. */
  | { type: "refused"; what: "door" }
  /** The sheet pinned beside the hidden panel has been read (it stays on the wall). */
  | { type: "read"; what: "uvnote" }
  /** The visitor has walked into the archives. */
  | { type: "enter"; what: "archives" }
  /** The restoration of the last memory has played to its end. */
  | { type: "restored" };

export type MuseumOptions = {
  touch: boolean;
  reducedMotion: boolean;
  /** Test mode: no pointer capture, so the scene can be driven by plain drags and clicks. */
  debug: boolean;
  /** Back from a game of the « Galerie haute » (`?depuis=galerie`): start on the balcony, in front of this room's door. */
  balcony?: string | null;
  /** Start inside a room of the « Galerie haute » (`?salle=cyber-escape`: the security room; `?salle=casino`: the casino). */
  start?: string | null;
  /** The shape of the receptionist's mouth while her recorded voice is heard (null otherwise): her lips follow it. */
  lips?: () => MouthShape | null;
};

export type MuseumState = {
  area: string;
  x: number;
  z: number;
  /** Where the others see this visitor's character (x): beside the eyes at the wall's screen, the same elsewhere. */
  seenX: number;
  /** Height of the visitor's feet above the rotunda's floor (the podium is 1.32 m high). */
  height: number;
  airborne: boolean;
  yaw: number;
  pitch: number;
  nearby: string | null;
  fps: number;
  locked: boolean;
  /** explore = walking; entering / inspect / leaving = the three stages of an examination. */
  mode: "explore" | "entering" | "inspect" | "leaving";
  /** Walking speed in metres per second, and whether the visitor is running. */
  speed: number;
  sprinting: boolean;
  sliding: boolean;
  /** What the floor is made of here, and how many grains of dust are in the air. */
  surface: string;
  dust: number;
  fov: number;
  /** Where the camera really is (it leaves the visitor's eyes during an examination). */
  camera: { x: number; y: number; z: number };
  /** Distance from the camera to the examined object, and the angles around it. */
  orbit: { distance: number; azimuth: number; elevation: number } | null;
  inspecting: string | null;
  /** The miniature museum: shown or not, which room is chosen, and how far the opening has gone (0 to 1). */
  overview: { open: boolean; room: string | null; floor: MiniFloor; reveal: number };
  /**
   * The flashlight: switched on or not, which light (white or ultraviolet), how bright the white beam really is
   * (softer while examining an object, 0 over the miniature museum), and how bright the ultraviolet one is.
   */
  light: { on: boolean; mode: LightMode; beam: number; uv: number };
  /** The hand that holds the flashlight: has the model arrived, which light is asked for, how far up the hand is (0 to 1). */
  hand: { ready: boolean; wanted: LightMode; raised: number };
  /** The secret quest: what is done, whether a paper is being read, whether the visitor is watching the armoured door open. */
  quest: { steps: string[]; reading: boolean; watching: boolean };
  /** The coffee of the security room: the machine, the visitor's energy (0–100) and the cups drunk. */
  coffee: { phase: Coffee["phase"]; energy: number; cups: number };
  /** The snacks of the security room: the visitor's health (0–100), which makes slides longer, and how many were eaten. */
  snacks: { health: number; eaten: number };
  /** The brick wall of the « Galerie haute », when the visitor is playing it. */
  arcade: (ArcadeState & { balls: { x: number; y: number }[]; paddle: number; bricks: number }) | null;
  /** « Le Mur à deux » on the wall (played or watched): its screen, the team's score and what is on the field. */
  duo: { role: string; screen: string; clock: number | null; score: number; lives: number; breaks: number; balls: { id: string; x: number; y: number }[]; paddles: { name: string; x: number }[] } | null;
  /** The access badges of the reception desk: the step of the sequence, the badge scanned, how far the camera has left the visitor's eyes. */
  access: { phase: AccessPhase; badge: AccessBadgeId | null; away: number };
  /** A cutscene playing (movement and look frozen): the badge turning into the gold MVP card. */
  cutscene: "mvp" | null;
  /** The casino table being played (null: none), whether its pieces (dice, ball, reels) are at rest, and what the camera looks at (tableFocus). */
  table: { game: TableGame | null; landed: boolean; focus: TableLook };
};

/** What the camera looks at, at a table of the casino (tableFocus). */
export type TableLook = "table" | "screen" | "spin" | "pull";

export type ReceptionEvent = "greet" | "taken" | "presented" | "read" | "worn" | "locked";
/** Where the visitor is with their badge. */
export type BadgeStep = "none" | "asked" | "held" | "scanning" | "read" | "wearing" | "worn";

/** Something drawn in the museum besides it (a shared visit's companions), moved at each frame. */
export type MuseumLayer = {
  group: THREE.Object3D;
  /** Once per frame, with the id of the area the visitor is in and where their eyes are on the floor plan. */
  tick(dt: number, area: string, eyes?: { x: number; z: number }): void;
};

export type MuseumApi = {
  dispose(): void;
  /** Adds a layer to the scene (`?visite=`: the other visitors). Returns what takes it away again. */
  addLayer(layer: MuseumLayer): () => void;
  setSaved(ids: readonly string[], animate: boolean): void;
  /** The secret quest's progress: papers taken, case opened. With `animate` the visitor watches the change. */
  setQuest(steps: readonly string[], animate: boolean): void;
  /** The page's buttons for the brick wall: launch the ball, pause, resume, or step back from the wall. */
  arcade(action: "launch" | "pause" | "resume" | "stop"): void;
  /** « Le Mur à deux »: the shared visit's link (null: no shared visit). */
  setDuoLink(link: DuoChannel | null): void;
  /**
   * « Le Mur à deux »: invite a companion (seat) to play, accept an invitation (the visitor walks to the screen),
   * invite the same partner again after a match, or go back to the solo game.
   */
  duo(action: { invite: number } | { accept: DuoPost } | "again" | "solo"): void;
  /**
   * The Cyber Escape mission's progress (the locks solved): the security room shows it. `known`: the server's
   * own answer (not the empty view before it), so that the guard cheers only what is solved from then on.
   */
  setCyber(solved: readonly string[], known?: boolean): void;
  /** What the casino room shows: where its wheel stops, and the card dealt (face down, then turned over). */
  setCasino(view: CasinoView): void;
  /**
   * Plays at a table of the casino (null: leaves it). While set, movement and the visit's keys are ignored except
   * E and Échap (which end the examination), and a click or a tap on that table's controls is `onTableControl`.
   */
  setTable(game: TableGame | null): void;
  /** Drives the dice table of the casino room (its dice, its controls' light, its screen). */
  diceTable(command: DiceTableCommand): void;
  /** Drives the roulette table of the casino room (its chips, its wheel and ball, its controls' light, its screen). */
  rouletteTable(command: RouletteTableCommand): void;
  /** Drives the slot machine of the casino room (its lever and reels, its lever's light, its screen). */
  jackpotTable(command: JackpotTableCommand): void;
  /** Drives the poker table of the casino room (its card and chips, its controls' light, its screen). */
  pokerTable(command: PokerTableCommand): void;
  /**
   * At the table being played (the dice, the roulette or the jackpot): the camera glides up to its screen (`screen`: on
   * a phone, once a result is in; held upright, the whole screen fits the view), down to the roulette's wheel (`spin`:
   * while the ball runs) or to the jackpot's reels and lever (`pull`: while the reels turn; a table without that view
   * stays on the table), or back to the table (`table`). Leaving the table brings it back to `table`. At once with
   * reduced motion.
   */
  tableFocus(on: TableLook): void;
  /** A paper or the journal covers the scene: the visitor stands still and the mouse is free. */
  setReading(on: boolean): void;
  /** The keypad's own sounds: a key pressed, a wrong code. */
  questSound(name: "key" | "deny"): void;
  /** In the archives: wakes the core and plays the restoration of the last memory. `onQuest` says when it has ended. */
  restoreMemory(): boolean;
  requestLock(): void;
  /** Joystick input: x = strafe, y = forward, each between -1 and 1. */
  setMove(x: number, y: number): void;
  /** Run button on phones (the Shift keys do the same on a keyboard). */
  setSprint(on: boolean): void;
  /** Slide button on phones (Ctrl or C on a keyboard). Only works while running. */
  slide(): void;
  /** Jump button on phones (Space on a keyboard). Only from the ground. */
  jump(): void;
  /** Flashlight button on phones (F on a keyboard): white light on, off; from ultraviolet, back to white. */
  toggleLight(): void;
  /** V on a keyboard: ultraviolet light on, off; from white, over to ultraviolet. */
  toggleUv(): void;
  setAudio(settings: AudioSettings): void;
  /** The narrator's voice is being heard: the atmosphere of the room is lowered meanwhile. */
  setNarrating(on: boolean): void;
  /** The receptionist is the one talking: their hands and mouth move. */
  hostSpeaks(on: boolean): void;
  /** The receptionist waves, or shows the way to the rotunda. */
  hostGesture(name: Gesture): void;
  /** The guard of the security room is the one talking: he talks with his hands and his jaw follows his voice. */
  guardSpeaks(on: boolean): void;
  /** Which hostess of the games' rooms is talking (null: none): her hands and her lips move. */
  hostessSpeaks(room: HostessRoom | null): void;
  /** The receptionist has asked for the badge: the visitor can take it out of their pocket. */
  askBadge(): void;
  /** The visitor's badge says who they are (null: a guest's « VISITEUR »): the held, worn and printed cards are reprinted. */
  setVisitor(face: BadgeFace | null): void;
  /** The visitor's new badge slides out of the printer on the counter; taken when the badge is asked for. */
  printBadge(): void;
  /**
   * The check-in's choices (and field) drawn between the visitor and the desk, or none (null). While shown
   * the visitor stands at the desk facing the receptionist: movement keys are ignored, the mouse is free,
   * and a click or a tap on a choice is `onChoice`. The page handles the keyboard meanwhile.
   */
  showDialogue(view: DialogueView | null): void;
  /** Once the reader has recognised the badge: its lanyard goes over the visitor's head. */
  wearBadge(): void;
  /** The doors of the hall open for whoever comes close. */
  openHall(): void;
  /** A returning visitor skips the welcome: badge around the neck, doors unlocked. */
  skipReception(): void;
  /** Scans an access badge of the reception desk (as the visitor pointing at it and pressing E): false when refused. */
  scanBadge(id: string): boolean;
  /** « Passer l’animation »: straight to the challenge, or straight back to the reception. */
  accessSkip(): void;
  /** « Retour à l’accueil », from the challenge's screen: the camera goes back the way it came. */
  accessBack(): void;
  /** Mouse and finger sensitivity: 1 is the default, 0.5 half as fast, 2 twice as fast. */
  setSensitivity(value: number): void;
  /** Test helper: what the sound engine is playing. */
  audio(): SoundProbe;
  /** Examine or enter whatever is in front of the visitor; ends an examination in progress. */
  interact(): void;
  /** Leave the examined exhibit, or close the miniature museum: the camera glides back to where the visitor stands. */
  endInspect(): void;
  /** Leave a room of the « Galerie haute » for the balcony, as through its doorway (the security room's « Retourner au balcon »). */
  leave(): void;
  /** Open the portal and show the miniature museum (from a room, the visitor is first taken back to the rotunda). */
  openOverview(): void;
  /** Choose a room on the miniature museum (null: look at the whole museum again). */
  pickRoom(slug: string | null): void;
  /** Close the miniature museum and walk into one of its rooms. */
  enterRoom(slug: string): void;
  /** Show the ground floor or the « Galerie haute » on the miniature museum. */
  setMapFloor(floor: MiniFloor): void;
  /** Pixels of the view hidden by the information panel, so the object stays centred in what is left. */
  setPanel(right: number, bottom: number): void;
  state(): MuseumState;
  /**
   * The badge turns into the gold MVP card (mvp-cutscene.ts), once the fade into the room is over. Nothing if it
   * is already gold or the cutscene has played: call it before `setVisitor` with `mvp: true`, which the cards
   * only show at the cutscene's end. Échap, E or a tap skips to the end.
   */
  playMvp(): void;
  /** Ends the MVP cutscene now, the badge gold (as Échap, E or a tap would). */
  skipMvp(): void;
  /** Test helper: advance the simulation by `frames` steps of 1/60 s, then draw once. */
  step(frames: number): void;
  /** Test helper: go straight to an exhibit, in whichever room it is, and examine it. */
  show(id: string): boolean;
  /** Test helper: put the visitor somewhere in the current area (`feet`: on the rotunda's balcony, give its height). */
  moveTo(x: number, z: number, yaw: number, feet?: number): void;
  /** Test helper: walk straight into a room, without the fade. */
  visit(slug: string): boolean;
  /** Test helper: turn the visitor's eyes to a point of the area. */
  aim(x: number, y: number, z: number): void;
  /** Test helper: the hand's settings and parts, to adjust its pose by eye. */
  hand(): ReturnType<Viewmodel["debug"]>;
  /**
   * Test helper: what the guard of the security room is doing and where he is (null until the room has been
   * entered). `"break"` sends him for his coffee now, instead of after 40 to 90 seconds of work; `"greet"`,
   * `"first"`, `"second"` and `"serve"` ask him for his greeting, a cheer or the coffee now; `"take"` takes the
   * cup he holds out, as the visitor's E would.
   */
  guard(action?: "break" | "take" | GuardRequest): ReturnType<Guard["probe"]> | null;
  /** Test helper: what the hostess of a games' room is doing (null until her room has been entered). */
  hostess(room: HostessRoom): ReturnType<Hostess["probe"]> | null;
  /** G on a keyboard, or the page's button: puts the night-vision glasses on, or takes them off (once given). */
  toggleGlasses(): void;
  /** Test helper: the passage behind the exit door, for the visit (`"key"` takes the key, `"open"` opens the hatch). */
  passage(action?: "key" | "open"): Passage;
  /** Test helper: the security room's wait for the coffee and the snack (snack-gate.ts). */
  gate(): SnackGate;
};

const EYE = 1.65;
const REACH = { exhibit: 3.4, door: 5.5, exit: 5.5, portal: 5, quest: 2.9, desk: 2.6, play: 2.8, arcade: 2.8, verrou: 2.8, casino: 3.0, "casino-control": 3, access: 2.6, archive: 2.6, choice: 2 };
/** How much of the flashlight's power is left on an object examined from a metre away: enough to read a detail, not to burn it out. */
const INSPECT_BEAM = 0.2;
/** How close and how far the camera may be from an examined object, in metres. */
const ORBIT = { min: 0.74, max: 2.0, low: -0.2, high: 0.75 };
/** The same for the miniature museum: it is looked at from above, and from further away. */
const MAP_ORBIT = { min: 1.0, max: 4.4, low: 0.22, high: 1.3 };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** How far a camera of `fovDeg` (vertical) stands for a region of `size` metres to fill a view of `aspect`, side to side or top to bottom. */
function fitDistance(size: { w: number; h: number }, fovDeg: number, aspect: number): number {
  const lens = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  return Math.max(size.h / 2 / lens, size.w / 2 / (lens * aspect));
}

export function createMuseum(
  container: HTMLElement,
  content: MuseumContent,
  events: MuseumEvents,
  options: MuseumOptions,
): MuseumApi {
  const highQuality = !options.touch;
  const renderer = new THREE.WebGLRenderer({ antialias: highQuality, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.touch ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = highQuality;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline:none;cursor:grab";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Vue en trois dimensions du musée");
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06070d);
  const fog = new THREE.FogExp2(0x06070d, 0.018);
  scene.fog = fog;
  // A neutral studio environment so that brass, gold and glass have something to reflect.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  const baseFov = options.touch ? 76 : 68;
  const inspectFov = options.touch ? 58 : 46;
  const camera = new THREE.PerspectiveCamera(baseFov, 1, 0.08, 90);

  // The light the visitor "brings" when leaning towards an object: off while walking.
  const keyLight = new THREE.PointLight(0xfff2e0, 0, 3.4, 2);
  scene.add(keyLight);

  const sound = createSound(options.debug);
  const dust = createDust();
  scene.add(dust.points);
  const torch = createFlashlight(highQuality, options.reducedMotion);
  scene.add(torch.group);
  // The hand that holds it. The light changes when the thumb's push clicks, not when the key is pressed.
  const hand = createViewmodel(environment, options.reducedMotion, (mode, from) => {
    torch.set(mode);
    sound.torch(mode, from);
    events.onLight(mode);
  });
  const rotunda = buildRotunda(content.rooms, content.exhibits, highQuality);
  scene.add(rotunda.group);
  const rooms = new Map<string, Area>();
  let savedIds: readonly string[] = [];
  let questSteps: readonly string[] = [];
  let reading = false; // a paper or the journal is open over the scene
  let talking = false; // the check-in's choices are shown at the desk
  /** Seconds left to bring the visitor to the desk, facing the receptionist, when the choices appear. */
  let talkGlide = 0;
  let pinSeen = false;
  /** The armoured door at work: the visitor stands still and their eyes go to it, for a few seconds. */
  let watch: { aim: THREE.Vector3; left: number } | null = null;

  /** The chamber at the end of the secret quest, once it has been built. */
  let vault: Archives | null = null;
  /** The reception hall, and whether its receptionist has already greeted this visitor. */
  let hall: Reception | null = null;
  let greeted = false;
  /** The security room's wait for the visitor's coffee and snack, after the guard's greeting (snack-gate.ts). */
  let snackGate: SnackGate = newSnackGate();
  /** The badge: asked for at the desk, taken out, read, then worn until the end of the visit. */
  let badgeStep: BadgeStep = "none";
  /** Who the visitor's badge names (null: a guest). */
  let visitorFace: BadgeFace | null = null;
  const worn = createWornBadge(options.reducedMotion);
  hand.scene.add(worn.group);
  /**
   * The MVP cutscene (mvp-cutscene.ts): its clock (it starts once the fade-in is over), and the gold laid over
   * the card.
   */
  let cutscene: {
    time: number;
    reduced: boolean;
    chimed: boolean;
    overlay: GoldOverlay | null;
    /** The card held up before the eyes, face on (null with reduced motion: the worn card turns gold instead). */
    presented: THREE.Group | null;
  } | null = null;
  let mvpPlayed = false;
  /** What the cards show: the gold card waits for the cutscene's end, whatever the page has said meanwhile. */
  const shownFace = (): BadgeFace | null => (cutscene && visitorFace?.mvp ? { ...visitorFace, mvp: false } : visitorFace);

  function playMvp() {
    if (cutscene || mvpPlayed || visitorFace?.mvp) return;
    mvpPlayed = true;
    const reduced = options.reducedMotion;
    const face = { ...(visitorFace ?? { name: null, code: null, level: 1 }), mvp: true };
    // The visitor holds their badge up before their eyes, face on: a card of its own in the hand's scene (whose
    // eye is at the origin, looking along -z), so that no finger hides it. The hand is put away meanwhile.
    let presented: THREE.Group | null = null;
    if (!reduced) {
      presented = buildBadgeCard(false, shownFace() ?? { name: null, code: null, level: 1, mvp: false });
      presented.position.set(0, -0.4, -0.215); // its distance is set each frame (tickCutscene)
      hand.scene.add(presented);
    }
    const card = presented ? findCard(presented, false) : findCard(hand.scene, true);
    cutscene = {
      time: 0,
      reduced,
      chimed: false,
      overlay: card ? goldOverlay(card, face, !reduced) : null,
      presented,
    };
    keys.clear();
  }

  function tickCutscene(dt: number, time: number) {
    const c = cutscene;
    // It starts once the fade into the room is over.
    if (!c || travelling) return;
    c.time += dt;
    const frame = mvpFrame(c.time, c.reduced);
    if (c.presented) {
      // Far enough for the card to take at most 55 % of the view's width (a phone held upright), never nearer
      // than 21.5 cm (it would fill a wide screen).
      const view = hand.camera;
      const across = 2 * Math.tan(THREE.MathUtils.degToRad(view.fov / 2)) * view.aspect;
      c.presented.position.z = -Math.max(0.215, BADGE.width / (0.55 * across));
      // From below the view up to before the eyes, the card's centre a little under the middle of the view.
      const up = THREE.MathUtils.smootherstep(frame.lift, 0, 1);
      c.presented.position.y = THREE.MathUtils.lerp(-0.4, BADGE.height / 2 + 0.01 - 0.022, up);
      c.presented.rotation.set(-0.08 * up, Math.sin(time * 0.9) * 0.06, Math.sin(time * 0.7) * 0.02);
    }
    if (!c.chimed && (c.reduced || frame.sweep !== null)) {
      c.chimed = true;
      sound.cue("gold");
    }
    c.overlay?.set(frame.gold, frame.sweep, frame.sparkle, time);
    if (frame.done) endCutscene();
  }

  /** The end, played or skipped: the cards are reprinted gold, the hand takes back what it held. */
  function endCutscene() {
    const c = cutscene;
    if (!c) return;
    cutscene = null;
    c.overlay?.dispose();
    if (c.presented) {
      hand.scene.remove(c.presented);
      c.presented.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        for (const material of [object.material].flat()) {
          (material as THREE.MeshStandardMaterial).map?.dispose();
          material.dispose();
        }
      });
    }
    if (!c.chimed) sound.cue("gold");
    visitorFace = { ...(visitorFace ?? { name: null, code: null, level: 1 }), mvp: true };
    printBadges(hand.scene, visitorFace);
    events.onMvpDone?.();
  }
  const pocket: Target = { kind: "desk", id: "pocket", verb: "Prendre le badge" };
  /** Seconds the reader still needs; how far the hand holds the badge out; when the locked doors last said why. */
  let scanLeft = 0;
  let offer = 0;
  let lockedToldAt = -60;
  const SCAN = 1.5;
  /** The access badges beside the reader: where their sequence is, and how far the camera has left the visitor's eyes. */
  let access: AccessState = idleAccess(options.reducedMotion);
  let accessAway = 0;
  // With reduced motion the camera does not fly: the view fades to black and back, under this veil.
  const veil = document.createElement("div");
  veil.style.cssText = "position:absolute;inset:0;background:#000;opacity:0;pointer-events:none";
  veil.setAttribute("aria-hidden", "true");
  container.appendChild(veil);

  /** The locks of the Cyber Escape mission already open, as the page last said. */
  let cyberSolved: readonly string[] = [];
  /** The progress above is the server's answer, not the empty view before it. */
  let cyberKnown = false;
  /** What the casino room shows, as the page last said. */
  let casinoView: CasinoView = emptyView;
  /** The casino table being played, as the page last said (null: none); whether its pieces are at rest; the control under the mouse. */
  let table: TableGame | null = null;
  let tableLanded = true;
  let tableHover: string | null = null;
  /** What the camera looks at, at the table: the table itself, its screen, the roulette's wheel or the jackpot's reels (tableFocus). */
  let tableLook: TableLook = "table";
  /** The framing the camera last took at the table (tableFraming's key); "" for none yet. */
  let tableFramed = "";
  /** The passage behind the exit door (couloir-plan.ts), for this visit only; the dark corridor once built. */
  let passage: Passage = newPassage();
  let corridor: Couloir | null = null;

  /** Rooms are built the first time they are entered (during the fade to black). The archives are one of them. */
  function roomArea(slug: string): Area | null {
    const existing = rooms.get(slug);
    if (existing) return existing;
    let built: Area;
    if (slug === RECEPTION.id) {
      built = hall = buildReception(content.rooms, highQuality, options.reducedMotion);
      if (options.lips) hall.host.lips(options.lips);
    } else if (slug === ARCHIVE.id) {
      built = vault = buildArchives(content.exhibits, highQuality, options.reducedMotion);
    } else if (slug === COULOIR.id) {
      built = corridor = buildCouloir(options.reducedMotion);
      corridor.show(passage, false);
    } else if (galleryRoom(slug)) {
      // The brick wall is built from the museum itself: one level per open room, one display case per exhibit.
      const open = content.rooms.filter((r) => r.open);
      const inOpen = content.exhibits.filter((e) => open.some((r) => r.slug === e.room));
      built = buildGalleryRoom(galleryRoom(slug)!, highQuality, {
        specs: inOpen.map(({ id, room, kind, year }) => ({ id, room, kind, year })),
        levels: open.map((r) => ({ room: r.slug, name: r.name })),
        exhibits: new Map(inOpen.map((e) => [e.id, { title: e.title, year: e.year, kind: e.kind, icon: e.icon }])),
        reducedMotion: options.reducedMotion,
        touch: options.touch,
      });
    } else {
      const info = content.rooms.find((r) => r.slug === slug);
      if (!info) return null;
      built = buildRoom(info, content.exhibits.filter((e) => e.room === slug), highQuality, options.reducedMotion);
    }
    built.group.visible = false;
    setRestored(built, savedIds, false);
    built.quest?.setSteps(questSteps, false);
    built.cyber?.setProgress(cyberSolved);
    // The guard's sips are heard from his mug, his cup filling from the machine; his lines are said by the narrator.
    built.guard?.onSip((at) => sound.cue("sip", at));
    built.guard?.onPour(() => sound.cue("brew", built.cyber?.coffeeAt));
    built.guard?.onLine((line) => {
      // « Prenez d’abord un café et quelques en-cas » : from now on the room waits for both.
      if (line === "greet") setGate(closeGate(snackGate));
      events.onGuardLine?.(line);
    });
    built.snackArrows?.show(gateArrows(snackGate));
    // A games' room's hostess: her lines are said by the narrator too, her lips following her recorded voice.
    const hostess = built.hostess;
    hostess?.onLine((line) => events.onHostessLine?.(hostess.room, line));
    if (options.lips) hostess?.lips(options.lips);
    if (options.lips) built.guard?.lips(options.lips);
    if (cyberKnown) built.guard?.progress(cyberSolved);
    built.casino?.show(casinoView);
    if (built.casino) {
      // The dice, the ball or the reels have landed: the page shows the result. (With reduced motion, during the throw's,
      // the spin's or the pull's own command.)
      built.casino.onTableLanded = (game) => {
        tableLanded = true;
        events.onTableLanded(game);
      };
    }
    built.hatch?.setOpen(passage.hatchOpen, false);
    scene.add(built.group);
    rooms.set(slug, built);
    return built;
  }

  let area: Area = rotunda;
  /** What a shared visit adds to the scene (addLayer): none in a solo visit. */
  const layers: MuseumLayer[] = [];
  let yaw = 0;
  let pitch = 0;
  let travelling = false;
  let locked = false;
  let disposed = false;
  let nearby: Target | null = null;
  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const move = { x: 0, y: 0 };
  const keys = new Set<string>();
  let sprintButton = false;
  let pace = WALK; // current top speed, eased between walking and running
  let stride = 0; // distance walked, counted in steps
  let foot = 0;
  const slide = newSlide();
  const body = newBody(); // the visitor's feet: on the floor, on a step, or falling
  let eyeLift = 0; // the height the view has reached: it follows the feet smoothly
  let jumpWanted = 0; // seconds during which a press on the jump key still counts
  let dip = 0; // the knees bend on landing: the view sinks a little, then comes back
  let dipGoal = 0;
  let crouch = 0; // 0 = standing, 1 = sliding close to the floor
  let lean = 0; // the camera rolls a little into a slide or a fast sidestep
  let peakSpeed = 0; // fastest speed since the visitor last stood still
  let sensitivity = 1;
  let everLocked = false;
  let lockRefusals = 0;
  let lockRefused = false;
  let skipMouse = false;
  let voiceTime = 0;
  // The coffee machine of the security room (room-life.ts): E brews a cup, E again drinks it, and the energy it
  // gives makes the visitor walk faster for about a minute, wherever they go.
  let coffee: Coffee = newCoffee();
  let shownEnergy = 0;
  const showCoffee = (drank = false) => {
    shownEnergy = Math.round(coffee.energy);
    const filled = coffee.phase === "brewing" ? 1 - coffee.brewLeft / BREW_SECONDS : coffee.phase === "ready" ? 1 : 0;
    for (const room of rooms.values()) room.cyber?.setCoffee(coffee.phase, filled);
    events.onCoffee?.(coffee, drank);
  };
  const brewOrDrink = () => {
    const before = coffee;
    coffee = pressCoffee(coffee);
    if (coffee === before) return;
    const drank = coffee.cups > before.cups;
    sound.cue(drank ? "sip" : "brew", area.cyber?.coffeeAt);
    showCoffee(drank);
    if (drank) gateTake("coffee");
  };
  // The start of the security room (snack-gate.ts): after the guard's greeting, the room waits for a coffee drunk
  // and a snack eaten; an arrow floats above each until it is taken, then the guard sends the visitor off.
  const setGate = (next: SnackGate) => {
    snackGate = next;
    for (const room of rooms.values()) room.snackArrows?.show(gateArrows(snackGate));
  };
  const gateTake = (item: GateItem) => {
    const { gate, opened } = takeGateItem(snackGate, item);
    setGate(gate);
    if (opened) area.guard?.unlocked();
  };
  /** What the guard holds out: the cup (the same energy as one from the machine), or the night-vision glasses. */
  const takeGuardItem = () => {
    const guard = area.guard;
    const item = guard?.take();
    if (!guard || !item) return;
    const at = guard.group.position.clone().setY(1.3);
    if (item === "glasses") {
      sound.cue("card", at);
      setPassage(takeGlasses(passage), "glasses");
      return;
    }
    coffee = drinkHandedCup(coffee);
    sound.cue("sip", at);
    showCoffee(true);
    gateTake("coffee");
  };
  /** The passage changed: the corridor and the hatches show it, and the page hears of it. */
  const setPassage = (next: Passage, note: PassageNote | null, animate = true) => {
    passage = next;
    corridor?.show(passage, animate);
    for (const room of rooms.values()) room.hatch?.setOpen(passage.hatchOpen, animate);
    events.onPassage?.({ passage, inCorridor: area === corridor }, note);
  };
  const toggleGlasses = () => {
    if (!passage.glasses || travelling) return;
    sound.cue("select");
    const next = switchGlasses(passage);
    setPassage(next, next.wearing ? "glassesOn" : "glassesOff");
  };
  /** The fastest the coffee lets anyone go, in metres per second: quick, but still a museum. */
  const TOP_PACE = 7.5;
  const paceFor = (running: boolean) => Math.min(TOP_PACE, (running ? SPRINT : WALK) * speedFactor(coffee.energy));
  // The snacks beside the machine (room-life.ts): each one fills the health bar to the top, and while it lasts
  // a slide goes up to three times further, wherever the visitor goes.
  let snacks: Snacks = newSnacks();
  let shownHealth = 0;
  const showSnacks = (ate = false) => {
    shownHealth = Math.round(snacks.health);
    events.onSnacks?.(snacks, ate);
  };
  const eat = () => {
    snacks = eatSnack(snacks);
    sound.cue("crunch", area.cyber?.snacksAt);
    showSnacks(true);
    gateTake("snack");
  };

  // ---- Examination state ---------------------------------------------------
  let inspectOn = false;
  /** What is being examined: an exhibit (then `station` is its display case) or an object of the quest. */
  let subject: Station | QuestSubject | null = null;
  let station: Station | null = null;
  let beamShown = 0;
  /** Under Salle Santé: 0 in the room, 1 in the maze. The museum's reflected light does not reach down there. */
  let under = 0;
  /** The atmosphere and the floor the visitor hears: the area's own, or the passage's once behind the wall. */
  let heard = "";
  let blend = 0; // 0 = at the visitor's eyes, 1 = at the object
  const orbit = { distance: 1.25, azimuth: 0, elevation: 0.1 };
  const orbitGoal = { distance: 1.25, azimuth: 0, elevation: 0.1 };
  /** How much of the view the page's panel hides (as the page says), and the same eased: the view never jumps when the panel changes. */
  const panelGoal = { right: 0, bottom: 0 };
  const panel = { right: 0, bottom: 0 };
  // ---- The miniature museum (the same camera, around the portal's tray) -------
  let mapOn = false; // the visitor is looking at the miniature
  let mapShown = false; // ... or the camera is still coming back from it
  let mapRoom: string | null = null;
  let mapFloor: MiniFloor = "bas";
  let hoverTime = 0;
  /** What the camera turns around: an exhibit, the miniature museum, or one of its rooms. */
  const orbitCentre = new THREE.Vector3();
  const orbitCentreGoal = new THREE.Vector3();
  /** Something of the quest far larger than an exhibit (the core of the archives): the camera keeps its distance and the room stays lit. */
  const grand = () => (subject && !("object" in subject) ? (subject.range ?? null) : null);
  const limits = () => (mapShown ? MAP_ORBIT : (grand() ?? ORBIT));

  // « Le Mur de l'Oubli », played on the wall of its room: declared before the first enter(), which reads it.
  let arcadeOn = false;
  /** 0 = walking, 1 = standing in front of the wall: the view eases from one to the other. */
  let arcadeK = 0;
  /** Where the pointer wants the paddle, in field units; null = the keys move it. */
  let aimX: number | null = null;

  function enter(next: Area, from?: string) {
    if (arcadeOn) stopArcade();
    // Watching a match on the wall: it stays on the wall, for whoever comes back.
    if (area?.arcade?.duo()?.role === "watch") area.arcade.stopDuo();
    area = next;
    blend = 0;
    subject = null;
    station = null;
    mapShown = false;
    rotunda.group.visible = next === rotunda;
    for (const room of rooms.values()) room.group.visible = room === next;
    const spawn = next.spawn(from);
    position.set(spawn.x, EYE, spawn.z);
    body.y = eyeLift = next.ground(spawn.x, spawn.z, spawn.y ?? 0);
    body.vy = 0;
    body.grounded = true;
    yaw = spawn.yaw;
    pitch = 0;
    velocity.set(0, 0, 0);
    watch = null;
    nearby = null;
    events.onNearby(null);
    events.onArea(next.name, next.id);
    sound.area(next.id);
    heard = next.id;
    if (next === vault) events.onQuest({ type: "enter", what: "archives" });
    // The dark corridor: no flashlight there, only the glasses. Out of it, the glasses come off.
    if (next === corridor) {
      if (torch.mode() !== "off" || (hand.ready() && hand.wanted() !== "off")) {
        if (hand.ready()) hand.want("off");
        else {
          torch.set("off");
          events.onLight("off");
        }
      }
      setPassage(passage, passage.wearing ? null : "dark", false);
    } else if (passage.wearing) setPassage({ ...passage, wearing: false }, "glassesOff", false);
    else if (from === COULOIR.id) setPassage(passage, null, false);
  }
  // Every visit starts in the reception hall; the rotunda is behind its glass doors.
  // Back from one of the gallery's games, the visitor finds themselves on the balcony, where they left it.
  const balcony = galleryRoom(options.balcony ?? undefined);
  const straightIn = galleryRoom(options.start ?? undefined);
  if (straightIn) enter(roomArea(straightIn.slug) ?? rotunda, rotunda.id);
  else if (balcony) enter(rotunda, balcony.slug);
  else enter(roomArea(RECEPTION.id) ?? rotunda);

  // ---- « Le Mur de l'Oubli », played on the wall of its room (its state is above, with the visit's) ----
  const FIELD_WIDTH = FIELD.w;
  const paddleCentre = () => {
    const paddle = area.arcade?.game().mur.paddle;
    return paddle ? paddle.x + paddle.w / 2 : FIELD_WIDTH / 2;
  };
  /** Where a point of the screen falls on the wall's plane, in field units. */
  const wallRay = new THREE.Raycaster();
  function wallPoint(ndc: THREE.Vector2): number | null {
    const arcade = area.arcade;
    if (!arcade) return null;
    wallRay.setFromCamera(ndc, camera);
    const { origin, direction } = wallRay.ray;
    if (Math.abs(direction.z) < 1e-4) return null;
    const t = (arcade.planeZ - origin.z) / direction.z;
    return t > 0 ? THREE.MathUtils.clamp(toFieldX(origin.x + direction.x * t), 0, FIELD_WIDTH) : null;
  }
  /** A lens wide enough to show the whole museum screen from where the player stands, on any display. */
  function arcadeFov(): number {
    const arcade = area.arcade;
    if (!arcade) return baseFov;
    return fieldFov(arcade.standZ - arcade.planeZ, width / height);
  }
  /** Tells the page how the game stands now, and what has just happened in it. */
  /** What the page was last told of a match (to tell it again only when that changes). */
  let duoShown = "";
  function arcadeUpdate(happened: ArcadeEvent[] = []) {
    const state = area.arcade?.state() ?? null;
    duoShown = state?.duo ? JSON.stringify(state) : "";
    events.onArcade(state, happened);
  }
  function startArcade() {
    const arcade = area.arcade;
    if (!arcade) return;
    arcadeOn = true;
    aimX = null;
    arcade.start(currentPrefs().slow);
    nearby = null;
    events.onNearby(null);
    arcadeUpdate();
  }
  // ---- « Le Mur à deux » ----
  let duoLink: DuoChannel | null = null;
  let watchCheck = 0;
  /** A finished or left match: its last post stays a few seconds, so that the partner hears it, then goes. */
  function retireDuo() {
    const arcade = area.arcade;
    const match = arcade?.duo();
    if (!arcade || !match) return;
    if (match.role !== "watch" && !match.over()) match.leave();
    arcade.stopDuo();
    const link = duoLink;
    const last = link?.outgoing();
    window.setTimeout(() => {
      if (link && link.outgoing() === last) link.publish(null);
    }, 3000);
  }
  function inviteDuo(seat: number) {
    const arcade = area.arcade;
    if (!arcade || !duoLink || !duoLink.available() || !arcadeOn) return;
    const current = arcade.duo();
    if (current?.role === "watch" || (current && !current.over() && current.view().screen !== "resultats")) return;
    if (current) retireDuo();
    const slow = currentPrefs().slow;
    arcade.startDuo(duoLink, newHeader(duoLink.me, seat, slow), "host", slow);
    arcadeUpdate();
  }
  function acceptDuo(invite: DuoPost) {
    const go = () => {
      const arcade = area.arcade;
      if (!arcade || !duoLink) return;
      if (!arcadeOn) startArcade();
      if (arcade.duo()) retireDuo();
      const match = arcade.startDuo(duoLink, invite.header, "guest", currentPrefs().slow);
      arcadeUpdate(match.answer(true).map((event) => ({ type: "duo", event })));
    };
    if (area.arcade) go();
    else travel(() => roomArea("galerie-mur"), area.id, go);
  }
  /** A visitor near the wall sees the match their companions are playing on it. */
  function watchDuo(dt: number) {
    const arcade = area.arcade;
    if (!arcade || !duoLink) return;
    const match = arcade.duo();
    if (match && match.role !== "watch") return;
    // At the console, the frame loop steps it; elsewhere in the room, here.
    if (match && !arcadeOn) arcade.step(dt, { move: 0, aim: null });
    watchCheck -= dt;
    if (watchCheck > 0) return;
    watchCheck = 0.5;
    const link = duoLink;
    const posts = link
      .present()
      .map((p) => link.heard(p.seat)?.post)
      .filter((post): post is DuoPost => Boolean(post && post.header.host !== link.me && post.header.guest !== link.me));
    const playing = posts.find((post) => post.phase === "play" && post.header.startAt > 0);
    if (!match && playing) {
      arcade.startDuo(link, playing.header, "watch", false);
      if (arcadeOn) arcadeUpdate();
    } else if (match && !posts.some((post) => post.header.match === match.header.match && post.phase !== "leave")) {
      // The players have left the wall (or the match ended a few seconds ago): the screen is free again.
      arcade.stopDuo();
      if (arcadeOn) arcadeUpdate();
    }
  }

  function stopArcade() {
    if (!arcadeOn) return;
    arcadeOn = false;
    const arcade = area.arcade;
    if (arcade?.duo()?.role !== "watch") retireDuo();
    // A game left halfway waits, paused, for the visitor to come back to the console.
    arcade?.leave();
    events.onArcade(null, []);
  }
  /** A press, a click or a tap while playing: resume a paused game, start, launch the ball, play again. */
  function arcadePress() {
    const arcade = area.arcade;
    if (!arcade) return;
    const match = arcade.duo();
    if (match?.role === "watch") return;
    // After a match, a press invites the same partner again.
    if (match && match.view().screen === "resultats") {
      const partner = match.role === "host" ? match.header.guest : match.header.host;
      return inviteDuo(partner);
    }
    if (match && match.over()) return;
    arcadeUpdate(arcade.press());
  }
  function arcadePause(paused: boolean) {
    const arcade = area.arcade;
    if (!arcade || arcade.paused() === paused) return;
    arcade.setPaused(paused);
    arcadeUpdate();
  }

  /** Walk through a doorway: fade to black, change room, fade back in. `then` runs once the visitor has arrived. */
  function travel(destination: () => Area | null, from: string, then?: () => void) {
    if (travelling) return;
    travelling = true;
    sound.cue("door");
    events.onFade(true);
    window.setTimeout(() => {
      if (disposed) return;
      const next = destination();
      if (next) {
        enter(next, from);
        place();
        renderer.compile(scene, camera); // prepare the new room while the screen is still black
        sound.cue("arrive");
      }
      events.onFade(false);
      window.setTimeout(() => {
        travelling = false;
        if (!disposed) then?.();
      }, 400);
    }, options.reducedMotion ? 60 : 420);
  }

  function startInspect(what: Station | QuestSubject) {
    inspectOn = true;
    subject = what;
    station = "object" in what ? what : null;
    const c = orbitCentre.copy(what.centre);
    orbit.azimuth = orbitGoal.azimuth = Math.atan2(position.x - c.x, position.z - c.z);
    orbit.elevation = orbitGoal.elevation = ("object" in what ? undefined : what.elevation) ?? 0.1;
    orbit.distance = orbitGoal.distance = ("distance" in what ? what.distance : 1.25) + (options.touch ? 0.2 : 0);
    keys.clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    sound.cue("examine", what.centre);
    events.onInspect(what.id);
  }

  function endInspect() {
    if (!inspectOn) return;
    inspectOn = false;
    keys.clear();
    // Leaving a table: a throw still in the air, a ball still running or reels still turning land at once (the page shows
    // that result), and its keys go back to the visit (the page clears it too).
    area.casino?.dice.stop();
    area.casino?.roulette.stop();
    area.casino?.jackpot.stop();
    // ... and the poker's card turning over lands too, the piece in hand put back where it was taken (nothing is answered).
    endDrag("cancel");
    area.casino?.poker.stop();
    // The page's own setTable(null) comes after this and then finds nothing to do: the cursor is reset here, as it does.
    if (table) canvas.style.cursor = "grab";
    table = null;
    tableLook = "table";
    tableFramed = "";
    hoverControl(null);
    sound.cue("close");
    area.archives?.open(null);
    if (mapOn) {
      mapOn = false;
      mapRoom = null;
      rotunda.overview.setSelected(null);
      rotunda.overview.setHover(null);
      canvas.style.cursor = "grab";
      events.onRoomPick(null);
      events.onOverview(false);
    } else {
      events.onInspect(null);
    }
    requestLock();
  }

  /** Opens the portal: the camera leaves the visitor, rises, and circles the miniature museum. */
  function startOverview() {
    if (travelling || inspectOn || blend > 0) return;
    // The portal and its miniature museum are in the rotunda: the reception hall comes first.
    if (area.id === RECEPTION.id) return;
    if (area !== rotunda) {
      // From a room: back to the rotunda first, then the portal opens.
      const from = area.id;
      travel(() => rotunda, from, startOverview);
      return;
    }
    inspectOn = true;
    mapOn = true;
    mapShown = true;
    mapRoom = null;
    // The portal always opens on the ground floor.
    mapFloor = "bas";
    rotunda.overview.setFloor("bas", true);
    rotunda.overview.setSelected(null);
    rotunda.overview.setHover(null);
    rotunda.overview.centreOf(null, orbitCentre);
    orbitCentreGoal.copy(orbitCentre);
    // The camera starts on the visitor's side, low, then rises and drifts a little around the museum.
    const far = 3.3;
    orbit.azimuth = Math.atan2(position.x - orbitCentre.x, position.z - orbitCentre.z);
    orbit.elevation = 0.3;
    orbit.distance = far + 0.5;
    orbitGoal.azimuth = orbit.azimuth + (options.reducedMotion ? 0 : 0.7);
    orbitGoal.elevation = 0.62;
    orbitGoal.distance = far;
    keys.clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    sound.cue("portal", orbitCentre);
    events.onRoomPick(null);
    events.onMapFloor("bas");
    events.onOverview(true);
  }

  /** The rooms that can be chosen on the miniature: the rotunda's, and the games' upstairs. */
  const onMiniature = (slug: string) => content.rooms.some((room) => room.slug === slug) || Boolean(galleryRoom(slug));

  function setMapFloor(floor: MiniFloor) {
    if (!mapOn || floor === mapFloor) return;
    mapFloor = floor;
    rotunda.overview.setFloor(floor, options.reducedMotion);
    rotunda.overview.setHover(null);
    // A room chosen on the other floor is let go: the camera looks at the whole museum again.
    if (mapRoom) pickRoom(null);
    sound.cue("panel");
    events.onMapFloor(floor);
  }

  function pickRoom(slug: string | null) {
    if (slug === FLOOR_SWITCH) {
      setMapFloor(mapFloor === "bas" ? "haut" : "bas");
      return;
    }
    const next = slug && onMiniature(slug) && floorOf(slug) === mapFloor ? slug : null;
    if (!mapOn || next === mapRoom) return;
    mapRoom = next;
    rotunda.overview.setSelected(next);
    rotunda.overview.centreOf(next, orbitCentreGoal);
    if (next) {
      // Come closer, turning the short way round to the side from which the room is best seen.
      const turn = rotunda.overview.viewAngle(next) - orbitGoal.azimuth;
      orbitGoal.azimuth += Math.atan2(Math.sin(turn), Math.cos(turn));
      orbitGoal.distance = 1.6;
      orbitGoal.elevation = 0.6;
    } else {
      orbitGoal.distance = 3.3;
      orbitGoal.elevation = 0.62;
    }
    sound.cue("select");
    events.onRoomPick(next);
  }

  function enterRoom(slug: string) {
    if (galleryRoom(slug)) {
      // Upstairs: straight into the game's room, as through its door on the balcony.
      if (!mapOn || travelling) return;
      endInspect();
      travel(() => roomArea(slug), rotunda.id);
      return;
    }
    const info = content.rooms.find((room) => room.slug === slug);
    if (!mapOn || !info || travelling) return;
    if (!info.open) {
      sound.cue("locked");
      events.onClosedDoor(info.name);
      return;
    }
    endInspect();
    travel(() => roomArea(slug), rotunda.id);
  }

  /** The visitor's own badge is in their hand or on its way to their neck: the access badges wait. */
  const handBusy = () => badgeStep === "held" || badgeStep === "scanning" || badgeStep === "read" || badgeStep === "wearing";

  /** An access badge is scanned: the card goes to the reader, and the sequence towards its challenge starts. */
  function startAccess(id: string): boolean {
    if (!hall || area !== hall || handBusy() || travelling || inspectOn || blend > 0 || arcadeOn || reading || watch) return false;
    const next = accessScan(access, id);
    if (next === access) return false;
    setAccess(next);
    keys.clear();
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    nearby = null;
    events.onNearby(null);
    canvas.style.cursor = "grab";
    // The visitor's eyes follow the card to the reader.
    if (access.phase === "scan") watch = { aim: hall.scannerCentre, left: 1.6 };
    return true;
  }

  /** Every change of step: its sound, and the page is told (it shows the messages and the screen). */
  function setAccess(next: AccessState) {
    const before = access.phase;
    access = next;
    if (next.phase === before) return;
    if (next.phase === "scan") sound.cue("reader", hall?.scannerCentre);
    else if (next.phase === "granted") sound.cue("granted", hall?.scannerCentre);
    else if (next.phase === "boot") sound.cue("select");
    else if (next.phase === "unzoom" || next.phase === "fade-out") sound.cue("close");
    events.onAccess(next.phase, next.badge);
  }

  function activate(target: Target) {
    if (travelling || inspectOn || blend > 0 || access.phase !== "idle") return;
    if (area.guard && gateBlocks(snackGate, target)) {
      // The coffee and the snack first: a nudge back to the counter (the arrows show where).
      sound.cue("locked");
      events.onGate?.(gateNote(snackGate));
      return;
    }
    if (target.kind === "door") {
      if (target.open) travel(() => roomArea(target.slug), rotunda.id);
      else {
        sound.cue("locked");
        events.onClosedDoor(target.name);
      }
    } else if (target.kind === "exit") {
      const from = area.id;
      const to = target.to;
      travel(() => (to && to !== rotunda.id ? roomArea(to) : rotunda), from);
    } else if (target.kind === "portal") {
      startOverview();
    } else if (target.kind === "arcade") {
      sound.cue("door");
      startArcade();
    } else if (target.kind === "play") {
      sound.cue("door");
      events.onPlay(target);
    } else if (target.kind === "verrou" && (target.lock === "guard-cup" || target.lock === "guard-glasses")) {
      // The cup the guard holds out: taken from his hand and drunk at once. Or the night-vision glasses: kept.
      takeGuardItem();
    } else if (target.kind === "verrou" && target.lock === "couloir-key") {
      // The key of the hatch, on its hook in the dark corridor.
      if (passage.key) return;
      sound.cue("key", corridor?.keyAt);
      setPassage(takeKey(passage), "key");
    } else if (target.kind === "verrou" && target.lock === "couloir-hatch") {
      // The hatch in the landing's ceiling: the key opens it (once open, it is a way through: see pick()).
      const tried = tryHatchBelow(passage);
      const at = corridor?.hatch3d.centre;
      if (tried.result === "locked") {
        sound.cue("locked", at);
        events.onPassage?.({ passage, inCorridor: true }, "belowLocked");
      } else if (tried.result === "opened") {
        sound.cue("unlatch", at);
        setPassage(tried.passage, "opened");
      }
    } else if (target.kind === "verrou" && target.lock === "mur-hatch") {
      // The hatch in the Mur room's floor: locked, and it does not open from this side.
      sound.cue("locked", area.hatch?.centre);
      events.onPassage?.({ passage, inCorridor: false }, "aboveLocked");
    } else if (target.kind === "verrou" && target.lock === "decor-coffee") {
      // The coffee machine is used where it stands: no close-up, no panel.
      brewOrDrink();
    } else if (target.kind === "verrou" && target.lock === "decor-snacks") {
      // The snacks too: one is eaten at once.
      eat();
    } else if (target.kind === "verrou") {
      // An object of the security room: the camera comes close to it and the page opens its lock.
      const found = area.cyber?.subjects.find((s) => s.id === `verrou:${target.lock}`);
      if (found) startInspect(found);
    } else if (target.kind === "casino") {
      // The casino's wheel or Nova: the camera comes close and the page opens its panel beside it.
      const found = area.casino?.subjects.find((s) => s.id === `casino:${target.id}`);
      if (found) startInspect(found);
    } else if (target.kind === "archive") {
      // A cabinet of the brick room's archives: its drawer slides out, the camera leans over it and the page shows its cards.
      const archives = area.archives;
      const found = archives?.subjects.find((s) => s.id === `archive:${target.room}`);
      if (!archives || !found) return;
      archives.open(target.room);
      sound.cue("paper", found.centre);
      startInspect(found);
    } else if (target.kind === "access") {
      startAccess(target.id);
    } else if (target.kind === "choice") {
      if (talking) events.onChoice(target.index);
    } else if (target.kind === "desk") {
      if (!hall) return;
      if (target.id === "pocket" && badgeStep === "asked") {
        // Out of the pocket: the hand comes up with the badge and its rolled lanyard.
        badgeStep = "held";
        hand.carry("badge");
        hall.setReader(true);
        sound.cue("paper");
        events.onReception("taken");
      } else if (target.id === "reader" && badgeStep === "held") {
        // Held out to the reader: the visitor watches it being read, without walking away.
        badgeStep = "scanning";
        scanLeft = SCAN;
        hall.setReader(false);
        hall.scan();
        sound.cue("reader", hall.scannerCentre);
        watch = { aim: hall.scannerCentre, left: SCAN + 0.4 };
        events.onReception("presented");
      } else return;
      nearby = null;
      events.onNearby(null);
    } else if (target.kind === "quest") {
      const quest = area.quest;
      if (!quest) return;
      if (target.id === "microscope" || target.id === "keypad" || target.id === "core") {
        // Examined like an exhibit: the camera goes to the object and can turn around it.
        const found = quest.subjects.find((s) => s.id === `quest:${target.id}`);
        if (found) startInspect(found);
      } else if (target.id === "uvnote") {
        // Read where it hangs: the sheet stays pinned to the wall.
        sound.cue("paper");
        events.onQuest({ type: "read", what: "uvnote" });
      } else if (target.id === "panel") {
        // The page records the discovery; the panel then slides away (setQuest).
        events.onQuest({ type: "open", what: "stairs" });
      } else if (target.id === "reader") {
        const way = quest.way;
        if (!way) return;
        if (!questSteps.includes("card")) {
          way.refuse();
          sound.cue("deny", way.doorCentre);
          events.onQuest({ type: "refused", what: "door" });
          return;
        }
        const seconds = way.swipe(camera, () => {
          sound.cue("granted", way.doorCentre);
          events.onQuest({ type: "open", what: "door" });
        });
        if (seconds > 0) {
          // The card is read, then the door opens: the visitor watches, without walking away.
          sound.cue("reader", way.doorCentre);
          watch = { aim: way.doorCentre, left: seconds + 3 };
          nearby = null;
          events.onNearby(null);
        }
      } else {
        const item = target.id;
        if (quest.collect(item, camera, () => events.onQuest({ type: "collect", item }))) sound.cue(item === "card" ? "card" : "paper");
      }
    } else if (target.kind === "casino-control") {
      // A control of the table being played (outside the table mode, pick never returns one).
      if (table === target.game) events.onTableControl(target.game, target.control);
    } else if (target.kind === "exhibit") {
      const found = area.stations.find((s) => s.id === target.id);
      if (found) startInspect(found);
    } else {
      // Every kind of target is handled above: a new one does not compile until it is.
      const unhandled: never = target;
      void unhandled;
    }
  }

  // ---- What is the visitor looking at? ------------------------------------
  const raycaster = new THREE.Raycaster();
  const centre = new THREE.Vector2(0, 0);
  const pointer = new THREE.Vector2(0, 0);
  let pointerInside = false;
  function pick(ndc: THREE.Vector2, reachScale = 1): Target | null {
    camera.updateMatrixWorld(); // the camera has just been placed: point from where it is now, not from the last drawn frame
    raycaster.setFromCamera(ndc, camera);
    raycaster.far = 9;
    // The targets are invisible boxes: a wall does not hide them. So what is behind the wall of the
    // hidden stairs cannot be pointed at from the room, nor the room's display cases from the stairs.
    const behindWall = area.quest?.way ? inPassage(position.x) : false;
    for (const hit of raycaster.intersectObjects(area.interactables, false)) {
      const target = hit.object.userData.target as Target;
      // The check-in's panels answer only while they are shown.
      if (target.kind === "choice" && !talking) continue;
      // A table's controls answer only while that table is played: otherwise the ray goes through them, to the station behind.
      if (target.kind === "casino-control" && table !== target.game) continue;
      const hidden = target.kind === "quest" && target.id === "reader";
      const shared = target.kind === "quest" && target.id === "panel";
      if (!shared && hidden !== behindWall) continue;
      // In the rotunda, a door is reached from its own floor: the rooms' from below, the games' from the balcony.
      const level = hit.object.userData.upstairs as boolean | undefined;
      if (level !== undefined && level !== upstairs(body.y)) continue;
      // The exit door, once the glasses are given, and an open hatch: ways through (couloir-plan.ts).
      return hit.distance <= REACH[target.kind] * reachScale ? passageTarget(target, passage, cyberSolved) : null;
    }
    return null;
  }
  /** The control of the table being played under the mouse lights up (null: none); the other table's stays dark. */
  function hoverControl(control: string | null) {
    if (control === tableHover) return;
    tableHover = control;
    area.casino?.dice.hover(table === "des" ? (control as DiceControlId | null) : null);
    area.casino?.roulette.hover(table === "roulette" ? (control as RouletteControlId | null) : null);
    area.casino?.jackpot.hover(table === "jackpot" ? (control as JackpotControlId | null) : null);
    area.casino?.poker.hover(table === "poker" ? (control as PokerTargetId | null) : null);
  }
  /** The control of the table being played under the pointer, if any. */
  function controlAt(event: { clientX: number; clientY: number }): Extract<Target, { kind: "casino-control" }> | null {
    const target = pick(toNdc(event, new THREE.Vector2()), 1.6);
    return target?.kind === "casino-control" ? target : null;
  }
  const toNdc = (event: { clientX: number; clientY: number }, out: THREE.Vector2) => {
    const rect = canvas.getBoundingClientRect();
    return out.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  };
  /** The room of the miniature museum under the cursor or the finger, if any. */
  function roomAt(event: { clientX: number; clientY: number }): string | null {
    raycaster.setFromCamera(toNdc(event, new THREE.Vector2()), camera);
    raycaster.far = 12;
    const hit = raycaster.intersectObjects(rotunda.overview.pickables, false)[0];
    return (hit?.object.userData.slug as string | undefined) ?? null;
  }
  /** With a free mouse you point with the cursor; otherwise with the centre of the view. */
  const aimsWithCursor = () => !locked && !options.touch && pointerInside;

  // ---- Input ---------------------------------------------------------------
  function requestLock() {
    if (options.touch || options.debug || inspectOn || lockRefused || talking || access.phase !== "idle") return;
    try {
      // Some browsers return a promise that rejects when the lock is refused.
      const result = canvas.requestPointerLock() as unknown;
      if (result instanceof Promise) result.catch(() => {});
    } catch {
      // Pointer capture unavailable: dragging to look still works.
    }
  }
  const onLockChange = () => {
    locked = document.pointerLockElement === canvas;
    // Escape frees the mouse before the page hears the key: at the wall, that pauses the game.
    if (!locked && arcadeOn) arcadePause(true);
    if (locked) {
      everLocked = true;
      lockRefusals = 0;
      skipMouse = true;
    }
    events.onLock(locked);
  };
  const onLockError = () => {
    // Refused once can be a click made too soon after Esc. Refused again, and never granted: dragging it is.
    lockRefusals += 1;
    if (!everLocked && lockRefusals >= 2) {
      lockRefused = true; // stop asking: every press would be refused again
      events.onLockRefused();
    }
  };
  const turn = (dx: number, dy: number, sensitivity: number) => {
    if (watch || cutscene) return;
    yaw -= dx * sensitivity;
    pitch = THREE.MathUtils.clamp(pitch - dy * sensitivity, -1.25, 1.25);
  };
  const swing = (dx: number, dy: number) => {
    orbitGoal.azimuth -= dx * 0.0065;
    orbitGoal.elevation = THREE.MathUtils.clamp(orbitGoal.elevation + dy * 0.005, limits().low, limits().high);
  };
  const zoom = (factor: number) => {
    orbitGoal.distance = THREE.MathUtils.clamp(orbitGoal.distance * factor, limits().min, limits().max);
  };
  const onMouseMove = (event: MouseEvent) => {
    if (!locked || inspectOn) return;
    if (arcadeOn) {
      // At the wall, the mouse moves the paddle instead of the eyes.
      const from = aimX ?? paddleCentre();
      aimX = THREE.MathUtils.clamp(from + THREE.MathUtils.clamp(event.movementX, -160, 160) * 1.2 * sensitivity, 0, FIELD_WIDTH);
      return;
    }
    // The first movement after the capture can be a jump from where the cursor was: skip it.
    // The others are capped, so that a hiccup of the mouse never throws the view around.
    if (skipMouse) {
      skipMouse = false;
      return;
    }
    const cap = (value: number) => THREE.MathUtils.clamp(value, -160, 160);
    turn(cap(event.movementX), cap(event.movementY), 0.0022 * sensitivity);
  };
  /**
   * F asks for the white light, V for the ultraviolet one. The same key again switches it off; the other
   * key goes straight from one light to the other. Only one is ever on.
   */
  function switchLight(key: "white" | "uv") {
    // Over the miniature museum the hand is lowered: nothing to switch. Around an object the light stays in the hand.
    if (travelling || reading || mapShown) return;
    // In the dark corridor no light works: only the night-vision glasses show the way.
    if (area === corridor) {
      events.onPassage?.({ passage, inCorridor: true }, "noTorch");
      return;
    }
    // The hand is busy with the badge.
    if (hand.carried() === "badge" || badgeStep === "held" || badgeStep === "scanning" || badgeStep === "read" || badgeStep === "wearing") return;
    const current: LightMode = hand.ready() ? hand.wanted() : torch.mode();
    const next: LightMode = current === key ? "off" : key;
    if (hand.ready()) {
      hand.want(next);
      return;
    }
    // The hand's model has not arrived (or was not wanted, to save data): the light works without it.
    const from = torch.mode();
    torch.set(next);
    sound.torch(next, from);
    events.onLight(next);
  }
  const toggleLight = () => switchLight("white");
  const toggleUv = () => switchLight("uv");
  function tryJump() {
    if (inspectOn || blend > 0 || travelling || reading || watch || cutscene) return;
    jumpWanted = JUMP.buffer;
  }
  function trySlide() {
    if (inspectOn || blend > 0 || travelling || reading || cutscene || !body.grounded) return;
    if (startSlide(slide, velocity.x, velocity.z, slideReach(snacks.health))) sound.slide(1);
  }

  const pointers = new Map<number, { x: number; y: number }>();
  /**
   * At the poker table, a piece moved by hand (a mouse or a pen: the table is a computer's): the pointer holding it.
   * While it is held the view never turns and nothing is clicked; letting it go puts the piece down (onTableDrop).
   */
  let dragging: { id: number; x: number; y: number } | null = null;
  const feltHit = new THREE.Vector3();
  /** Where the pointer meets the poker table's felt (its plane), in the room; null when it points above the horizon. */
  function feltPoint(event: { clientX: number; clientY: number }): THREE.Vector3 | null {
    const poker = area.casino?.poker;
    if (!poker) return null;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(toNdc(event, new THREE.Vector2()), camera);
    return raycaster.ray.intersectPlane(poker.feltPlane(), feltHit);
  }
  /** The poker's piece under the pointer (its card or its bet chips), when the table is played. */
  const pieceOf = (control: string | null): PokerPiece | null => (control === "carte" ? "card" : control === "jetons" ? "chips" : null);
  /** The poker's piece under the pointer, preferred to any other target it crosses (a zone under the card...). */
  function pieceAt(event: { clientX: number; clientY: number }): PokerPiece | null {
    const poker = area.casino?.poker;
    if (!poker) return null;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(toNdc(event, new THREE.Vector2()), camera);
    raycaster.far = 9;
    for (const hit of raycaster.intersectObjects(poker.interactables, false)) {
      const piece = hit.object.userData.piece as PokerPiece | undefined;
      if (piece) return piece;
    }
    return null;
  }
  /**
   * Ends a drag at the poker table (pokerDragEnd decides): the button let go after a real move puts the piece down (the
   * table settles the card on a zone, or leaves it where it lies) and tells the page; anything else puts it back where it
   * was taken and tells nothing. `at`: where the pointer was let go.
   */
  function endDrag(how: "up" | "cancel" | "lost" | "leave" | "blur", at?: { clientX: number; clientY: number }) {
    const held = dragging;
    if (!held) return;
    dragging = null;
    if (canvas.hasPointerCapture(held.id)) canvas.releasePointerCapture(held.id);
    canvas.style.cursor = "grab";
    const poker = area.casino?.poker;
    if (!poker) return;
    const moved = at ? Math.hypot(at.clientX - held.x, at.clientY - held.y) : 0;
    if (pokerDragEnd(how, moved) === "cancel") {
      poker.cancel();
      return;
    }
    // The piece first comes under the pointer where it was let go (a last move may not have been told yet).
    const last = at ? feltPoint(at) : null;
    if (last) poker.dragTo(last);
    const put = poker.release();
    if (put && table === "poker") events.onTableDrop?.("poker", put.piece, put.zone);
  }
  let pinch = 0;
  let tap: { id: number; x: number; y: number; time: number } | null = null;
  const pinchDistance = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onPointerDown = (event: PointerEvent) => {
    sound.unlock();
    // A tap or a click skips the MVP cutscene.
    if (cutscene) return endCutscene();
    if (reading) return;
    if (arcadeOn) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (event.pointerType === "mouse" && !locked) requestLock();
      arcadePress();
      return;
    }
    if (locked) {
      if (nearby) activate(nearby);
      return;
    }
    if (dragging) return;
    if (table === "poker" && inspectOn && event.pointerType !== "touch" && event.button === 0 && pointers.size === 0) {
      // At the poker table, a press on the card or the bet chips takes it in hand (when the table lets it move).
      const piece = pieceAt(event);
      const at = piece ? feltPoint(event) : null;
      if (piece && at && area.casino?.poker.grab(piece, at)) {
        dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture unavailable: the piece still follows the pointer over the canvas.
        }
        hoverControl(null);
        canvas.style.cursor = "grabbing";
        return;
      }
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    tap = pointers.size === 1 ? { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() } : null;
    if (pointers.size === 2) pinch = pinchDistance();
    canvas.setPointerCapture(event.pointerId);
    if (inspectOn) {
      canvas.style.cursor = "grabbing";
      // A press starts a drag around the table: the control the mouse was over goes dark.
      hoverControl(null);
    }
    // One press on the scene captures the mouse: from then on, moving it is enough to look around.
    // (A press on a display case or a door is a click on that object instead.)
    const free = event.pointerType === "mouse" && event.button === 0 && !inspectOn && blend === 0;
    if (free && !pick(toNdc(event, new THREE.Vector2()), 1.6)) requestLock();
  };
  const onPointerMove = (event: PointerEvent) => {
    pointerInside = true;
    toNdc(event, pointer);
    if (dragging) {
      if (event.pointerId !== dragging.id) return;
      // The piece in hand follows the pointer on the felt; out of the canvas, it goes back where it was taken.
      const rect = canvas.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        endDrag("leave");
        return;
      }
      const at = feltPoint(event);
      if (at) area.casino?.poker.dragTo(at);
      return;
    }
    if (arcadeOn && !locked) {
      const last = pointers.get(event.pointerId);
      if (event.pointerType === "mouse") {
        // A free mouse: the paddle goes where the cursor points on the wall.
        aimX = wallPoint(pointer);
      } else if (last) {
        // A finger sliding anywhere on the screen moves the paddle by as much.
        const from = aimX ?? paddleCentre();
        aimX = THREE.MathUtils.clamp(from + ((event.clientX - last.x) / Math.max(1, width)) * FIELD_WIDTH * 1.4, 0, FIELD_WIDTH);
        last.x = event.clientX;
        last.y = event.clientY;
      }
      return;
    }
    const last = pointers.get(event.pointerId);
    if (mapOn && !last && event.pointerType === "mouse" && performance.now() - hoverTime > 50) {
      // The mouse moves over the miniature museum: the room under it answers.
      hoverTime = performance.now();
      const slug = roomAt(event);
      rotunda.overview.setHover(slug);
      canvas.style.cursor = slug ? "pointer" : "grab";
    }
    if (table && inspectOn && !last && event.pointerType === "mouse") {
      // The mouse moves over the table being played: the control under it lights up.
      const control = controlAt(event);
      hoverControl(control && control.game === table ? control.control : null);
      // The poker's card and chips are taken in hand; every other control is clicked.
      canvas.style.cursor = control ? (table === "poker" && pieceOf(control.control) ? "grab" : "pointer") : "grab";
    }
    if (!last || locked) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    last.x = event.clientX;
    last.y = event.clientY;
    if (inspectOn) {
      if (pointers.size >= 2) {
        // Two fingers: pinch to come closer or step back.
        const distance = pinchDistance();
        if (pinch > 0 && distance > 0) zoom(pinch / distance);
        pinch = distance;
      } else {
        swing(dx, dy);
      }
    } else if (blend === 0 && pointers.size === 1) {
      turn(dx, dy, (options.touch ? 0.0058 : 0.004) * sensitivity);
    }
  };
  const onPointerUp = (event: PointerEvent) => {
    if (dragging?.id === event.pointerId) {
      endDrag("up", event);
      return;
    }
    if (!pointers.delete(event.pointerId)) return;
    if (arcadeOn) return;
    pinch = 0;
    canvas.style.cursor = "grab";
    const start = tap;
    tap = null;
    if (!start || start.id !== event.pointerId) return;
    const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (moved > 7 || performance.now() - start.time > 450) return;
    if (mapOn) {
      // A tap or a click on a room of the miniature museum chooses it; beside the rooms, it clears the choice.
      pickRoom(roomAt(event));
      return;
    }
    if (table) {
      // At a table: a tap or a click on one of its controls plays it (the page decides what it does); elsewhere, nothing.
      const control = controlAt(event);
      if (control) events.onTableControl(control.game, control.control);
      return;
    }
    if (inspectOn || blend > 0) return;
    // A tap or a plain click on a display case or a door. (A click on anything else has already
    // captured the mouse, when the button went down.)
    const target = pick(toNdc(event, new THREE.Vector2()), 1.6);
    if (target) activate(target);
  };
  /** The browser took the pointer back (a system gesture...). At a table only the bookkeeping is cleared, so a
   *  cancelled touch never plays a control; elsewhere it ends like a release, as before. */
  const onPointerCancel = (event: PointerEvent) => {
    if (dragging?.id === event.pointerId) {
      endDrag("cancel");
      return;
    }
    if (!table) {
      onPointerUp(event);
      return;
    }
    if (!pointers.delete(event.pointerId)) return;
    pinch = 0;
    canvas.style.cursor = "grab";
    if (tap?.id === event.pointerId) tap = null;
  };
  /** The pointer held by a piece in hand was taken back (by the browser): the piece goes back where it was taken. */
  const onLostCapture = (event: PointerEvent) => {
    if (dragging?.id === event.pointerId) endDrag("lost");
  };
  const onPointerLeave = () => {
    if (dragging) endDrag("leave");
    pointerInside = false;
    hoverControl(null);
  };
  const onWheel = (event: WheelEvent) => {
    if (!inspectOn) return;
    event.preventDefault();
    zoom(Math.exp(THREE.MathUtils.clamp(event.deltaY, -240, 240) * 0.0014));
  };

  const tagOf = (event: KeyboardEvent) => (event.target as HTMLElement | null)?.tagName ?? "";
  /** Typing text: every key belongs to the field. */
  const inText = (event: KeyboardEvent) => {
    const element = event.target as HTMLInputElement | null;
    const tag = tagOf(event);
    return tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && !/^(radio|checkbox|button|submit)$/.test(element?.type ?? ""));
  };
  /** On a button, a link or a choice: arrows, Enter and Space belong to it. */
  const onControl = (event: KeyboardEvent) => /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(tagOf(event));
  const NAVIGATION = /^(Arrow|Space|Enter)/;

  const onKeyDown = (event: KeyboardEvent) => {
    sound.unlock();
    // During the MVP cutscene every key waits, except Échap and E, which skip to its end.
    if (cutscene) {
      if (!event.repeat && (event.code === "Escape" || event.code === "KeyE")) {
        event.preventDefault();
        endCutscene();
      }
      return;
    }
    if (reading || talking) return; // the paper on screen, or the check-in, has its own keys
    if (event.code === "Escape" && inspectOn) {
      endInspect();
      return;
    }
    // At a table, the page plays with the keys (arrows, Entrée, Espace, 1, 2, T, C...): the visit keeps only E and Échap.
    if (tableKeyOwner(event.code, table) === "page") return;
    if (inText(event) || (NAVIGATION.test(event.code) && onControl(event))) return;
    if (arcadeOn) {
      // At the wall: left and right move the paddle, Space launches, P pauses, Escape steps back.
      keys.add(event.code);
      if (NAVIGATION.test(event.code)) event.preventDefault();
      if (event.repeat) return;
      if (event.code === "Escape") stopArcade();
      else if (event.code === "KeyP") arcadePause(!area.arcade?.paused());
      else if (/^(Space|Enter|ArrowUp|KeyW)$/.test(event.code)) {
        aimX = null;
        arcadePress();
      } else if (/^(ArrowLeft|ArrowRight|KeyA|KeyD)$/.test(event.code)) aimX = null;
      return;
    }
    // event.code is the key's position, so this is WASD on QWERTY and ZQSD on AZERTY.
    keys.add(event.code);
    if (NAVIGATION.test(event.code)) event.preventDefault();
    // Ctrl is the slide key: held with a movement key it must not open "save page" or "bookmark".
    if (event.ctrlKey && /^Key[WASDQZC]$/.test(event.code)) event.preventDefault();
    if (event.repeat) return;
    if (inspectOn) {
      if (event.code === "KeyE") endInspect();
      else if (event.code === "KeyF" && !event.ctrlKey && !event.metaKey && !event.altKey) toggleLight();
      else if (event.code === "KeyV" && !event.ctrlKey && !event.metaKey && !event.altKey) toggleUv();
    } else if (event.code === "Space") {
      tryJump();
    } else if (event.code === "KeyF" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      toggleLight();
    } else if (event.code === "KeyV" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      toggleUv();
    } else if (event.code === "KeyG" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      toggleGlasses();
    } else if ((event.code === "KeyE" || event.code === "Enter") && nearby) {
      activate(nearby);
    } else if (event.code === "ControlLeft" || event.code === "ControlRight" || event.code === "KeyC") {
      trySlide();
    }
  };
  const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
  const onBlur = () => {
    keys.clear();
    endDrag("blur");
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("lostpointercapture", onLostCapture);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  document.addEventListener("pointerlockchange", onLockChange);
  document.addEventListener("pointerlockerror", onLockError);
  document.addEventListener("mousemove", onMouseMove);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);

  let width = 1;
  let height = 1;
  const resize = () => {
    width = container.clientWidth || 1;
    height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    hand.resize(width / height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  // ---- Frame loop ----------------------------------------------------------
  const clock = new THREE.Clock();
  const wish = new THREE.Vector3();
  const walkPosition = new THREE.Vector3();
  const walkQuaternion = new THREE.Quaternion();
  const orbitPosition = new THREE.Vector3();
  const orbitQuaternion = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const lookMatrix = new THREE.Matrix4();
  const UP = new THREE.Vector3(0, 1, 0);
  const ahead = new THREE.Vector3();
  const held = (...codes: string[]) => codes.some((code) => keys.has(code));
  let frame = 0;
  let frames = 0;
  let fps = 0;
  let fpsSince = performance.now();
  let pickTime = 0;
  let bobHeight = 0;
  let sprintKick = 0;
  let time = 0; // simulated seconds, drives every animation
  let lastView = "";

  /**
   * What the camera frames at the table being played (null: no table). On a wide screen, the table and its whole
   * screen (the table's subject); on a phone held upright (narrower than 640 px), the tray or the wheel and felt alone
   * above the bar; and after a result there (tableFocus), the whole screen, side to side. While the roulette's ball
   * runs (tableFocus "spin"), its wheel up close, and while the jackpot's reels turn ("pull"), the reels and the lever
   * up close, on any screen. `key` tells one framing from another.
   */
  function tableFraming(): { key: string; centre: THREE.Vector3; elevation: number; distance: number } | null {
    if (table === "poker") {
      // The poker (a computer only): the whole felt from above the visitor's rail with the screen behind it, to move the
      // pieces while Nova's statement and then the verdict read; its screen alone when asked (tableFocus "screen").
      const views = area.casino?.pokerViews;
      if (!views || !subject || "object" in subject) return null;
      if (tableLook === "screen") return { key: "screen", centre: views.screen.centre, elevation: views.screen.elevation, distance: fitDistance(views.screen.size, inspectFov, width / height) * 1.06 };
      return { key: "table", ...views.play };
    }
    const views = table === "roulette" ? area.casino?.rouletteViews : table === "jackpot" ? area.casino?.jackpotViews : area.casino?.diceViews;
    if (!table || !subject || "object" in subject || !views) return null;
    const upright = width < 640 && height > width;
    const close =
      tableLook === "spin" && table === "roulette" ? area.casino?.rouletteViews.spin : tableLook === "pull" && table === "jackpot" ? area.casino?.jackpotViews.pull : undefined;
    if (close) return { key: `${tableLook}${upright ? "-upright" : ""}`, centre: close.centre, elevation: close.elevation, distance: fitDistance(close.size, inspectFov, width / height) };
    if (tableLook === "screen") {
      const whole = fitDistance(views.screen.size, inspectFov, width / height) * 1.06;
      return { key: upright ? "screen-upright" : "screen", centre: views.screen.centre, elevation: views.screen.elevation, distance: upright ? whole : orbitGoal.distance };
    }
    if (upright) return { key: "upright", ...views.upright };
    return { key: "table", centre: subject.centre, elevation: subject.elevation ?? 0.1, distance: subject.distance + (options.touch ? 0.2 : 0) };
  }

  /** Puts the camera where it belongs: at the visitor's eyes, at the object, or in between. */
  function place() {
    const k = easeInOut(blend);
    // People who asked for less motion keep the slide, without the plunge and without the roll.
    const drop = crouch * SLIDE.drop * (options.reducedMotion ? 0.3 : 1);
    walkPosition.set(position.x, EYE + eyeLift + bobHeight - drop - dip, position.z);
    walkQuaternion.setFromEuler(euler.set(pitch, yaw, lean));
    if (k > 0 && (subject || mapShown)) {
      const c = orbitCentre;
      // The miniature museum is wide: where the plan leaves only a small part of the view (a narrow
      // window, a phone), the camera steps back so that the whole tray still fits in what is left.
      const lens = Math.tan(THREE.MathUtils.degToRad(inspectFov) / 2);
      const across = 0.41 / lens / ((width - panel.right) / height);
      const upright = 0.27 / lens / ((height - panel.bottom) / height);
      // The core of the archives is tall: where a panel takes the bottom of the screen (a phone), the camera steps back as well.
      const wide = grand();
      const fit = mapShown ? THREE.MathUtils.clamp(Math.max(across, upright), 1, 2.4) : wide ? THREE.MathUtils.clamp(height / (height - panel.bottom), 1, 1.8) : 1;
      // ... but never through the wall of the chamber.
      const distance = Math.min(orbit.distance * fit, wide?.reach ?? Infinity);
      const flat = Math.cos(orbit.elevation) * distance;
      orbitPosition.set(c.x + Math.sin(orbit.azimuth) * flat, c.y + Math.sin(orbit.elevation) * distance, c.z + Math.cos(orbit.azimuth) * flat);
      orbitQuaternion.setFromRotationMatrix(lookMatrix.lookAt(orbitPosition, c, UP));
      camera.position.lerpVectors(walkPosition, orbitPosition, k);
      camera.quaternion.slerpQuaternions(walkQuaternion, orbitQuaternion, k);
      keyLight.position.copy(orbitPosition).addScaledVector(UP, 0.45);
    } else {
      camera.position.copy(walkPosition);
      camera.quaternion.copy(walkQuaternion);
    }
    // Around an exhibit the rest of the room recedes; around the miniature museum the rotunda brightens instead.
    // Around the core of the archives nothing changes: the room is part of what is shown.
    const whole = grand() !== null;
    keyLight.intensity = (mapShown ? 3 : whole ? 0 : 7) * k;
    fog.density = 0.018 + (mapShown ? -0.006 : whole ? 0 : 0.04) * k;
    area.ambient.intensity = area.ambientBase * (1 + (mapShown ? 0.4 : whole ? 0 : -0.35) * k);

    // Lens: a little wider when running, tighter on an object; and the object is
    // centred in the part of the screen that the information panel leaves free.
    const fov = THREE.MathUtils.lerp(THREE.MathUtils.lerp(baseFov + sprintKick, arcadeFov(), easeInOut(arcadeK)), inspectFov, k);
    const offsetX = Math.round(panel.right * 0.5 * k);
    const offsetY = Math.round(panel.bottom * 0.5 * k);
    // The hand moves by the whole panel, so that it stays in the corner of what is left of the view.
    const handX = Math.round(panel.right * k);
    const handY = Math.round(panel.bottom * k);
    const view = `${fov.toFixed(2)}|${handX}|${handY}|${width}|${height}`;
    if (view !== lastView) {
      lastView = view;
      camera.fov = fov;
      if (offsetX || offsetY) camera.setViewOffset(width, height, offsetX, offsetY, width, height);
      else if (camera.view) camera.clearViewOffset();
      camera.updateProjectionMatrix();
      if (handX || handY) hand.camera.setViewOffset(width, height, handX, handY, width, height);
      else if (hand.camera.view) hand.camera.clearViewOffset();
    }
    placeForAccess();
  }

  // The camera of the access badges' sequence: from the visitor's eyes to the wide shot of the hall, then
  // along a curve over the counter to the receptionist's screen, which it faces straight on, close enough to fill the view.
  const shotFrom = new THREE.Vector3();
  const shotTo = new THREE.Vector3();
  const shotLook = new THREE.Vector3();
  const quatFrom = new THREE.Quaternion();
  const quatTo = new THREE.Quaternion();
  function pose(name: AccessPose, at: THREE.Vector3, turn: THREE.Quaternion) {
    if (name === "eye" || !hall) {
      at.copy(walkPosition);
      turn.copy(walkQuaternion);
      return;
    }
    if (name === "wide") {
      at.copy(hall.wide.from);
      turn.setFromRotationMatrix(lookMatrix.lookAt(at, hall.wide.at, UP));
      return;
    }
    const { centre, normal, width: w, height: h } = hall.screen;
    const tall = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    // Close enough for the glass to cover the whole view, whatever the shape of the window.
    const distance = Math.min(h / 2 / tall, w / 2 / (tall * camera.aspect)) * 0.96;
    at.copy(centre).addScaledVector(normal, distance);
    turn.setFromRotationMatrix(lookMatrix.lookAt(at, centre, UP));
  }
  function placeForAccess() {
    const shot = accessShot(access);
    accessAway = shot.from === "eye" && shot.to === "eye" ? 0 : shot.from === "eye" ? shot.k : shot.to === "eye" ? 1 - shot.k : 1;
    if (!hall || area !== hall || accessAway === 0) return;
    pose(shot.from, shotFrom, quatFrom);
    pose(shot.to, shotTo, quatTo);
    const flying = (shot.from === "wide" && shot.to === "screen") || (shot.from === "screen" && shot.to === "wide");
    if (!flying) {
      camera.position.lerpVectors(shotFrom, shotTo, shot.k);
      camera.quaternion.slerpQuaternions(quatFrom, quatTo, shot.k);
      return;
    }
    // Towards the screen (or back from it): k is how close to the screen the camera is.
    const k = shot.from === "screen" ? 1 - shot.k : shot.k;
    const screenAt = shot.from === "screen" ? shotFrom : shotTo;
    const { centre, normal } = hall.screen;
    // The curve bends out in front of the screen and above it: the camera comes to the glass straight on,
    // without crossing the receptionist or the screen itself.
    const bend = shotLook.copy(centre).addScaledVector(normal, 1.3).addScaledVector(UP, 0.45);
    const p = curve(hall.wide.from, bend, screenAt, k);
    camera.position.set(p.x, p.y, p.z);
    shotLook.copy(hall.wide.at).lerp(centre, Math.min(1, k * 1.4));
    camera.quaternion.setFromRotationMatrix(lookMatrix.lookAt(camera.position, shotLook, UP));
  }

  /** The feet follow the floor (steps), rise and fall (jump), or drop when the floor ends; the view follows the feet. */
  function settle(dt: number) {
    const inAir = !body.grounded;
    const impact = stepBody(body, area.ground(position.x, position.z, body.y), dt, area.ceiling(position.x, position.z, body.y));
    if (inAir && body.grounded) {
      // Landing: a thud, the knees bend, and a little dust after a real jump.
      const strength = THREE.MathUtils.clamp((impact - 1) / 7.5, 0.15, 1);
      sound.land(strength);
      if (!options.reducedMotion) {
        dipGoal = 0.05 + 0.11 * strength;
        if (strength > 0.3) dust.puff(position.x, position.z, body.y, strength);
      }
    }
    eyeLift += (body.y - eyeLift) * (1 - Math.exp(-dt * (body.grounded ? 16 : 40)));
    dip += (dipGoal - dip) * (1 - Math.exp(-dt * 26));
    dipGoal *= Math.exp(-dt * 9);
  }

  function update(dt: number) {
    time += dt;
    // The examination: glide in over about a second, back a little faster.
    const duration = options.reducedMotion ? 0.12 : inspectOn ? (mapOn ? 1.9 : 1.05) : 0.8;
    blend = THREE.MathUtils.clamp(blend + (inspectOn ? dt : -dt) / duration, 0, 1);
    if (blend === 0 && !inspectOn) {
      subject = null;
      station = null;
      mapShown = false;
    }

    for (const side of ["right", "bottom"] as const) {
      const gap = panelGoal[side] - panel[side];
      panel[side] = Math.abs(gap) < 1 ? panelGoal[side] : panel[side] + gap * (1 - Math.exp(-dt * 7));
    }
    if (subject || mapShown) {
      if (inspectOn) {
        const sideways = (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0);
        const inOut = (held("KeyS", "ArrowDown", "Minus", "NumpadSubtract") ? 1 : 0) - (held("KeyW", "ArrowUp", "Equal", "NumpadAdd") ? 1 : 0);
        orbitGoal.azimuth += sideways * dt * 1.5;
        if (inOut) zoom(Math.exp(inOut * dt * 1.2));
        if (reading && subject && !("object" in subject) && subject.drift && !options.reducedMotion) {
          // A text is on screen: the camera turns slowly around the object by itself.
          orbitGoal.azimuth += dt * subject.drift;
          if (vault?.restoring()) {
            // The last memory comes back: the camera steps back and looks up, to take in the whole room.
            const ease = 1 - Math.exp(-dt * 0.7);
            orbitGoal.distance += (5.6 - orbitGoal.distance) * ease;
            orbitGoal.elevation += (-0.14 - orbitGoal.elevation) * ease;
          }
        }
      }
      // Something against a wall (the security room's objects) is seen from the front only.
      if (subject && !("object" in subject) && subject.facing !== undefined) {
        orbitGoal.azimuth = subject.facing;
        orbitGoal.elevation = subject.elevation ?? 0.1;
      }
      // The miniature museum is heavier than an exhibit: the camera moves around it more slowly.
      const ease = 1 - Math.exp(-dt * (mapShown ? 4.5 : 11));
      if (mapShown) orbitCentre.lerp(orbitCentreGoal, ease);
      let rise = ease;
      const framing = tableFraming();
      if (framing) {
        // At a table: the camera frames the table, its pieces alone on a phone held upright, the screen or the wheel (tableFocus),
        // and glides from one to the other.
        orbitGoal.elevation = framing.elevation;
        if (framing.key !== tableFramed) {
          // A new framing also sets the distance (afterwards the visitor may zoom).
          tableFramed = framing.key;
          orbitGoal.distance = framing.distance;
        }
        rise = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 3.5);
        orbitCentre.lerp(framing.centre, rise);
      }
      orbit.azimuth += (orbitGoal.azimuth - orbit.azimuth) * ease;
      orbit.elevation += (orbitGoal.elevation - orbit.elevation) * rise;
      orbit.distance += (orbitGoal.distance - orbit.distance) * rise;
    }

    if (watch) {
      watch.left -= dt;
      if (!options.reducedMotion) {
        // The eyes go to the door, and the view tightens a little on it.
        const dx = watch.aim.x - position.x;
        const dz = watch.aim.z - position.z;
        const ease = 1 - Math.exp(-dt * 3.2);
        const turnTo = Math.atan2(-dx, -dz) - yaw;
        yaw += Math.atan2(Math.sin(turnTo), Math.cos(turnTo)) * ease;
        pitch += (Math.atan2(watch.aim.y - (EYE + eyeLift), Math.hypot(dx, dz)) - pitch) * ease;
        sprintKick += (-8 - sprintKick) * (1 - Math.exp(-dt * 2));
      }
      if (watch.left <= 0) watch = null;
    }
    if (!arcadeOn || area.arcade?.duo()?.role === "watch") watchDuo(dt);
    const arcade = arcadeOn ? area.arcade : undefined;
    arcadeK = THREE.MathUtils.clamp(arcadeK + (arcade ? dt : -dt) / (options.reducedMotion ? 0.1 : 0.7), 0, 1);
    if (arcade) {
      const happened = arcade.step(dt, { move: (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0) + move.x, aim: aimX });
      if (happened.length) arcadeUpdate(happened);
      else if (arcade.duo()) {
        // A match's screen changes (the partner accepted, paused, came back) without an event of this PC's:
        // the page hears of it when something it shows has changed, not every frame.
        const key = JSON.stringify(arcade.state());
        if (key !== duoShown) arcadeUpdate();
      }
      // The visitor steps in front of the wall and takes it all in: the eyes at the centre, the best view.
      // Their character, for the others, stands at its own place beside it (`seen`): see `standSlot`.
      const ease = 1 - Math.exp(-dt * (options.reducedMotion ? 30 : 4));
      position.x += (arcade.centre.x - position.x) * ease;
      position.z += (arcade.standZ - position.z) * ease;
      yaw += Math.atan2(Math.sin(-yaw), Math.cos(-yaw)) * ease;
      const up = Math.atan2(arcade.centre.y - (EYE + eyeLift), arcade.standZ - arcade.planeZ);
      pitch += (up - pitch) * ease;
    }
    if (talking && talkGlide > 0) {
      // The choices have appeared: the visitor steps up to the desk and faces the receptionist.
      talkGlide = options.reducedMotion ? 0 : talkGlide - dt;
      const ease = options.reducedMotion ? 1 : 1 - Math.exp(-dt * 6);
      position.x += (RECEPTION.guest.x - position.x) * ease;
      position.z += (RECEPTION.guest.z - position.z) * ease;
      const towards = -Math.PI / 2 - yaw;
      yaw += Math.atan2(Math.sin(towards), Math.cos(towards)) * ease;
      pitch += (DIALOGUE.pitch - pitch) * ease;
    }
    const exploring = !arcadeOn && !inspectOn && blend === 0 && !travelling && !reading && !watch && access.phase === "idle";
    if (exploring) {
      // At the desk, during the check-in, the visitor stands still (they can still look around).
      const still = talking || cutscene !== null;
      const forward = still ? 0 : (held("KeyW", "ArrowUp") ? 1 : 0) - (held("KeyS", "ArrowDown") ? 1 : 0) + move.y;
      const strafe = still ? 0 : (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0) + move.x;
      const moving = forward !== 0 || strafe !== 0;
      const running = moving && (held("ShiftLeft", "ShiftRight") || sprintButton);
      // Speed changes gradually: you lean into a run and settle back into a walk.
      pace += (paceFor(running) - pace) * (1 - Math.exp(-dt * 4.5));
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const fromX = position.x;
      const fromZ = position.z;
      // The jump: from the ground only. From a slide, the visitor leaves the floor with the slide's speed.
      jumpWanted = Math.max(0, jumpWanted - dt);
      if (jumpWanted > 0 && jump(body)) {
        jumpWanted = 0;
        if (slide.on) {
          stopSlide(slide);
          sound.slide(0);
          pace = paceFor(running);
        }
        sound.jump();
      }
      if (slide.on) {
        // Sliding: momentum decides where you go, not the keys. You can still look around.
        velocity.set(slide.x * slide.speed, 0, slide.z * slide.speed);
      } else {
        wish.set(-sin * forward + cos * strafe, 0, -cos * forward - sin * strafe);
        if (wish.lengthSq() > 1) wish.normalize();
        wish.multiplyScalar(pace);
        // Smooth start and stop; in the air the visitor keeps their momentum and steers only a little.
        velocity.lerp(wish, 1 - Math.exp(-dt * 10 * (body.grounded ? 1 : JUMP.airControl)));
      }
      position.x += velocity.x * dt;
      position.z += velocity.z * dt;
      collide(position, area.colliders, body.y);
      area.constrain(position, body.y);
      collide(position, area.colliders, body.y);
      // A rise taller than a step is a wall: give up the move, or keep the part of it that runs along the wall.
      const wall = (x: number, z: number) => !canStepOnto(body, area.ground(x, z, body.y));
      if (wall(position.x, position.z)) {
        if (!wall(position.x, fromZ)) position.z = fromZ;
        else if (!wall(fromX, position.z)) position.x = fromX;
        else position.set(fromX, EYE, fromZ);
      }
      settle(dt);

      if (slide.on) {
        // Walls, columns and display cases stop a slide like they stop a walk: we compare the
        // distance really covered with the distance intended.
        const intended = slide.speed * dt;
        const progress = intended > 0 ? Math.hypot(position.x - fromX, position.z - fromZ) / intended : 1;
        if (!options.reducedMotion) dust.emit(position.x, position.z, slide.x, slide.z, slide.speed, dt, body.y);
        const outcome = stepSlide(slide, dt, progress);
        if (outcome === "sliding") {
          sound.slide(slide.speed / SLIDE.top);
        } else {
          sound.slide(0);
          if (outcome === "blocked") {
            sound.cue("bump");
            velocity.set(0, 0, 0);
          } else {
            velocity.set(slide.x * slide.speed, 0, slide.z * slide.speed);
          }
          pace = paceFor(running);
        }
      } else {
        stepSlide(slide, dt, 1); // counts down the pause before the next slide
      }

      // The speed really reached, not the one wished for: against a wall nobody walks, so no footsteps.
      const covered = dt > 0 ? Math.hypot(position.x - fromX, position.z - fromZ) / dt : 0;
      const speed = Math.min(covered, Math.hypot(velocity.x, velocity.z));
      const effort = THREE.MathUtils.clamp((speed - WALK) / (SPRINT - WALK), 0, 1);
      if (!slide.on && body.grounded) {
        const before = Math.floor(stride);
        // One step every 1.25 m at a walk, 1.75 m at a run: about two steps a second, then three.
        stride += (speed * dt) / (1.25 + 0.5 * effort);
        if (Math.floor(stride) !== before && speed > 0.7) {
          foot = 1 - foot;
          sound.step(effort, foot);
        }
      }
      // Coming to a halt: the sole brakes, once, louder after a run.
      peakSpeed = Math.max(peakSpeed, speed);
      if (speed < 0.5) {
        if (peakSpeed > 2 && !moving) sound.scuff(Math.min(1, peakSpeed / SPRINT));
        peakSpeed = 0;
      }
      // The view leans a little into a slide or a fast sidestep (the visitor's own right is (cos, -sin)).
      const sideways = (velocity.x * cos - velocity.z * sin) / SPRINT;
      const leanGoal = options.reducedMotion ? 0 : -sideways * (slide.on ? 0.07 : 0.018) + (slide.on ? 0.028 : 0);
      lean += (leanGoal - lean) * (1 - Math.exp(-dt * 9));
      crouch += ((slide.on ? 1 : 0) - crouch) * (1 - Math.exp(-dt * (slide.on ? 14 : 7)));
      if (options.reducedMotion) {
        bobHeight = 0;
        sprintKick = 0;
      } else {
        // The head dips at each footfall; a touch more when running, never a shake.
        const bob = slide.on || !body.grounded ? 0 : -(0.02 + 0.014 * effort) * Math.min(1, speed / 1.4) * Math.cos(stride * Math.PI * 2);
        bobHeight += (bob - bobHeight) * (1 - Math.exp(-dt * 30));
        sprintKick += ((slide.on ? 9 : effort * 6) - sprintKick) * (1 - Math.exp(-dt * 6));
      }

      const through = area.trigger(position, body.y);
      if (through) activate(through);

      pickTime += dt;
      if (pickTime > 0.09) {
        pickTime = 0;
        const cursor = aimsWithCursor();
        // The badge is in the visitor's own pocket: it can be taken from anywhere in the hall.
        const target = pick(cursor ? pointer : centre, cursor ? 1.3 : 1) ?? (area === hall && badgeStep === "asked" && !talking ? pocket : null);
        if (JSON.stringify(target) !== JSON.stringify(nearby)) {
          nearby = target;
          events.onNearby(target);
          // In the casino, the station the visitor stands near lights up.
          area.casino?.highlight(target?.kind === "casino" ? target.id : null);
          canvas.style.cursor = target && cursor ? "pointer" : "grab";
          if (target?.kind === "choice") events.onChoiceHover(target.index);
        }
      }
    } else {
      if (slide.on) {
        slide.on = false;
        sound.slide(0);
      }
      velocity.set(0, 0, 0);
      pace = WALK;
      peakSpeed = 0;
      jumpWanted = 0;
      settle(dt); // a jump in progress still comes down
      bobHeight *= Math.exp(-dt * 8);
      if (!watch) sprintKick *= Math.exp(-dt * 6);
      crouch *= Math.exp(-dt * 7);
      lean *= Math.exp(-dt * 9);
    }
    dust.update(dt);

    // The coffee brews and the energy wears off, whatever the visitor is doing.
    const cup = coffee;
    coffee = tickCoffee(coffee, dt);
    if (coffee.phase !== cup.phase) sound.cue("brewed", area.cyber?.coffeeAt);
    if (coffee.phase !== cup.phase || Math.round(coffee.energy) !== shownEnergy) showCoffee();
    else if (coffee.phase === "brewing") for (const room of rooms.values()) room.cyber?.setCoffee("brewing", 1 - coffee.brewLeft / BREW_SECONDS);
    // And the snacks' health wears off too.
    snacks = tickSnacks(snacks, dt);
    if (Math.round(snacks.health) !== shownHealth) showSnacks();

    // The display case the visitor is close to has a quiet voice of its own; it is clearer
    // during an examination, and fainter for a souvenir that has not been saved yet.
    voiceTime += dt;
    if (voiceTime > 0.2) {
      voiceTime = 0;
      let closest: Station | null = station;
      if (!closest && exploring) {
        let best = 4.6;
        for (const station of area.stations) {
          const distance = Math.hypot(station.centre.x - position.x, station.centre.z - position.z);
          if (distance < best) {
            best = distance;
            closest = station;
          }
        }
      }
      const presence = subject ? 1 : closest?.futur && !closest.restored ? 0.3 : 0.6;
      // Without a display case near, the room's machines speak: in the security room, the server racks, heard
      // from where they stand (loud beside them, low across the room).
      const racks = !closest ? area.cyber?.racks : undefined;
      if (racks) sound.voice(SOC_RACKS_VOICE, racks, 1);
      else sound.voice(closest?.id ?? null, closest?.centre ?? null, presence);
    }

    if (area === hall && !greeted && hostGreets(position.x, position.z)) {
      greeted = true;
      events.onReception("greet");
    }
    // The badge: the reader takes its time, then turns green; the lanyard takes its time over the head.
    if (badgeStep === "scanning") {
      scanLeft -= dt;
      if (scanLeft <= 0) {
        badgeStep = "read";
        hall?.confirm();
        sound.cue("granted", hall?.scannerCentre);
        events.onReception("read");
      }
    } else if (badgeStep === "wearing" && worn.worn()) {
      badgeStep = "worn";
      hand.carry("torch");
      events.onReception("worn");
    }
    // The access badges: the sequence moves on, and the hall shows it (cards, reader, screen).
    if (access.phase !== "idle" && access.phase !== "open") setAccess(accessStep(access, dt));
    if (hall) {
      hall.setBadges(!handBusy());
      const hover = exploring && nearby?.kind === "access" ? nearby.id : null;
      hall.access(access, hover, accessBadge(access.badge ?? hover ?? "")?.colour ?? null);
      const light = accessScreenLight(access);
      hall.setScreen(options.reducedMotion || access.phase !== "boot" ? light : light * (0.8 + 0.2 * Math.sin(time * 38)));
    }
    veil.style.opacity = accessFade(access).toFixed(3);
    offer += ((badgeStep === "scanning" ? 1 : 0) - offer) * (options.reducedMotion ? 1 : 1 - Math.exp(-dt * 9));
    hand.flash(badgeStep === "scanning" ? 0x6fc6ff : 0x4dff9a, badgeStep === "scanning" ? 0.5 * offer : badgeStep === "read" ? 0.35 : 0);
    worn.tick(time, dt, { pitch, speed: Math.hypot(velocity.x, velocity.z), stride });
    tickCutscene(dt, time);
    if (area === hall && badgeStep !== "worn" && time - lockedToldAt > 8 && atReceptionDoors(position.x, position.z)) {
      lockedToldAt = time;
      sound.cue("locked");
      events.onReception("locked");
    }
    // Behind the wall of Salle Santé: the stone of the passage underfoot, its own still air, and less and less
    // light from the museum (phones, which have no ultraviolet light, keep a little more).
    const way = area.quest?.way;
    // In the dark corridor behind the exit door, the same: nothing shows but through the night-vision glasses.
    const dark = area === corridor && !passage.wearing;
    const deep = way ? passageGloom(position.x, position.z) : dark ? 1 : 0;
    under += (deep - under) * (1 - Math.exp(-dt * 3));
    if (under < 0.001) under = 0;
    scene.environmentIntensity = 0.28 * (1 - (area === corridor ? 0.97 : highQuality ? 0.92 : 0.5) * under);
    const hearing = way && inPassage(position.x) ? PASSAGE_SOUND : arcadeOn ? MUR_PLAY_SOUND : area.id;
    if (hearing !== heard) {
      heard = hearing;
      sound.area(hearing);
    }
    area.tick(time, dt, {
      focusId: exploring && nearby?.kind === "exhibit" ? nearby.id : null,
      inspectId: subject?.id ?? null,
      k: easeInOut(blend),
      x: position.x,
      z: position.z,
      overview: mapOn,
    });
    for (const layer of layers) layer.tick(dt, area.id, position);
    place();
    const walking = 1 - easeInOut(blend);
    // Over the miniature museum the hand is lowered. Around an examined object it stays up, and the
    // light is softened: from a metre away the full beam would burn the object out.
    const holding = mapShown ? walking : 1;
    beamShown = mapShown ? walking : THREE.MathUtils.lerp(INSPECT_BEAM, 1, walking);
    hand.tick(time, dt, {
      allowed: travelling || cutscene?.presented ? 0 : holding * (1 - arcadeK) * (1 - accessAway),
      yaw,
      pitch,
      speed: Math.hypot(velocity.x, velocity.z),
      stride,
      effort: THREE.MathUtils.clamp((pace - WALK) / (SPRINT - WALK), 0, 1) * Math.min(1, Math.hypot(velocity.x, velocity.z) / WALK),
      crouch,
      rise: body.grounded ? 0 : body.vy,
      dip,
      // The rooms are kept dim around their display cases; under Salle Santé it is almost black.
      daylight: area === rotunda || area.id === RECEPTION.id ? 1 : 0.62 * (1 - 0.7 * under),
      offer,
      // The hand lifts the badge while the lanyard comes up, and lets go as it passes over the head.
      // During the MVP cutscene, it brings the badge up before the eyes.
      lift: badgeStep === "wearing" ? Math.sin(Math.min(1, worn.progress() / 0.8) * Math.PI * 0.5) : 0,
    });
    hand.glow(torch.level() * holding, torch.uvLevel() * holding);
    torch.tick(time, dt, camera, beamShown, canvas.height, hand.visible() ? hand : null);
    // The engraved code: seen for good once the visitor has really looked at it.
    if (!pinSeen && !travelling && !reading && area.quest?.sees(camera, torch.level(), dt)) {
      pinSeen = true;
      sound.cue("found");
      events.onQuest({ type: "found", what: "pin" });
    }
    ahead.set(0, 0, -1).applyQuaternion(camera.quaternion);
    sound.listener(camera.position, ahead.x, ahead.z);
  }

  /** The museum first; then the hand over it, with a depth of its own so that it never sinks into a wall. */
  function draw() {
    renderer.render(scene, camera);
    // The camera has left the visitor's eyes (the access badges' sequence): their hand stays with them.
    if (accessAway > 0) return;
    if (!hand.visible() && !worn.visible()) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(hand.scene, hand.camera);
    renderer.autoClear = true;
  }

  function loop() {
    if (disposed) return;
    frame = requestAnimationFrame(loop);
    update(Math.min(clock.getDelta(), 0.05));
    draw();
    frames += 1;
    const now = performance.now();
    if (now - fpsSince >= 1000) {
      fps = Math.round((frames * 1000) / (now - fpsSince));
      frames = 0;
      fpsSince = now;
    }
  }
  loop();

  const round = (value: number) => Number(value.toFixed(2));

  return {
    setMove(x, y) {
      move.x = x;
      move.y = y;
    },
    setSprint(on) {
      sprintButton = on;
    },
    slide: trySlide,
    jump() {
      sound.unlock();
      tryJump();
    },
    toggleLight() {
      sound.unlock();
      toggleLight();
    },
    toggleUv() {
      sound.unlock();
      toggleUv();
    },
    setAudio(settings) {
      sound.configure(settings);
      sound.unlock();
    },
    setNarrating(on) {
      sound.duck(on);
    },
    hostSpeaks(on) {
      hall?.host.speaking(on);
    },
    guardSpeaks(on) {
      for (const room of rooms.values()) room.guard?.speaking(on);
    },
    hostessSpeaks(which) {
      for (const room of rooms.values()) room.hostess?.speaking(room.hostess.room === which);
    },
    hostGesture(name) {
      hall?.host.gesture(name);
    },
    askBadge() {
      if (badgeStep === "none") badgeStep = "asked";
      hall?.takePrinted();
    },
    setVisitor(face) {
      visitorFace = face;
      printBadges(hand.scene, shownFace());
    },
    playMvp,
    skipMvp: endCutscene,
    printBadge() {
      hall?.printOut(visitorFace);
      sound.cue("paper");
    },
    showDialogue(view) {
      const next = view !== null && hall !== null && area === hall;
      hall?.dialogue(next ? view : null);
      if (next === talking) return;
      talking = next;
      keys.clear();
      move.x = 0;
      move.y = 0;
      nearby = null;
      events.onNearby(null);
      // Closed, the mouse stays free: the next click on the scene captures it again (asking now, without a
      // click, would be refused by the browser).
      talkGlide = talking ? 1.2 : 0;
      if (talking && document.pointerLockElement === canvas) document.exitPointerLock();
    },
    wearBadge() {
      if (badgeStep !== "read") return;
      badgeStep = "wearing";
      worn.putOn(options.reducedMotion);
      sound.cue("paper");
    },
    openHall() {
      hall?.setLocked(false);
    },
    scanBadge(id) {
      sound.unlock();
      return startAccess(id);
    },
    accessSkip() {
      const next = accessSkip(access);
      if (next === access) return;
      if (next.phase === "open") watch = null;
      setAccess(next);
    },
    accessBack() {
      setAccess(accessBack(access));
    },
    skipReception() {
      greeted = true;
      if (badgeStep !== "worn") {
        badgeStep = "worn";
        worn.putOn(true);
        hand.carry("torch");
        hall?.setReader(false);
        hall?.confirm();
        events.onReception("worn");
      }
      hall?.setLocked(false);
    },
    setSensitivity(value) {
      sensitivity = THREE.MathUtils.clamp(value, 0.2, 3);
    },
    audio: () => sound.probe(),
    requestLock,
    interact() {
      sound.unlock();
      // The page's E button, on a phone: it skips the MVP cutscene like E.
      if (cutscene) return endCutscene();
      if (access.phase !== "idle") return;
      if (inspectOn) endInspect();
      else if (nearby) activate(nearby);
    },
    endInspect,
    leave() {
      if (area.id === rotunda.id) return;
      if (inspectOn) endInspect();
      travel(() => rotunda, area.id);
    },
    openOverview() {
      sound.unlock();
      startOverview();
    },
    pickRoom,
    enterRoom,
    setMapFloor,
    moveTo(x, z, nextYaw, feet = 0) {
      position.set(x, EYE, z);
      body.y = eyeLift = area.ground(x, z, feet);
      body.vy = 0;
      body.grounded = true;
      velocity.set(0, 0, 0);
      yaw = nextYaw;
      pitch = 0;
    },
    hand: () => hand.debug(),
    guard(action) {
      const guard = [...rooms.values()].find((room) => room.guard)?.guard;
      if (action === "break") guard?.takeBreak();
      else if (action === "take") takeGuardItem();
      else if (action) guard?.request(action);
      return guard?.probe() ?? null;
    },
    hostess(which) {
      return [...rooms.values()].find((room) => room.hostess?.room === which)?.hostess?.probe() ?? null;
    },
    toggleGlasses,
    gate: () => snackGate,
    passage(action) {
      if (action === "key") setPassage(takeKey(passage), "key");
      else if (action === "open") setPassage({ ...takeKey(passage), hatchOpen: true }, "opened");
      return passage;
    },
    visit(slug) {
      const room = roomArea(slug);
      if (!room) return false;
      inspectOn = false;
      enter(room, rotunda.id);
      return true;
    },
    aim(x, y, z) {
      const dx = x - position.x;
      const dz = z - position.z;
      yaw = Math.atan2(-dx, -dz);
      pitch = THREE.MathUtils.clamp(Math.atan2(y - (EYE + eyeLift), Math.hypot(dx, dz)), -1.25, 1.25);
    },
    setQuest(steps, animate) {
      const fresh = (step: string) => animate && steps.includes(step) && !questSteps.includes(step);
      const opened = fresh("case");
      const pushed = fresh("stairs");
      const unlocked = fresh("door");
      questSteps = [...steps];
      pinSeen = steps.includes("pin");
      for (const room of rooms.values()) room.quest?.setSteps(steps, animate);
      if (opened) sound.cue("unlatch", area.quest?.subjects.find((s) => s.id === "quest:keypad")?.centre);
      const way = area.quest?.way;
      if (pushed) sound.cue("panel", way?.panelCentre);
      if (unlocked) sound.cue("vault", way?.doorCentre);
      if (way && !steps.includes("stairs") && inPassage(position.x)) {
        // The quest was restarted from behind the wall: the panel is shut again, so the visitor is put back in the room.
        const from = area;
        enter(from, rotunda.id);
      }
      if (area === vault && !steps.includes("door")) {
        // ... or from the archives: the armoured door is locked again, so the visitor is taken back up to the room.
        const room = roomArea(PASSAGE.room);
        if (inspectOn) endInspect();
        if (room) enter(room, rotunda.id);
      }
    },
    restoreMemory() {
      const chamber = vault;
      // Only while the core is being examined: not if the visitor has stepped back in the same instant.
      if (!chamber || area !== chamber || !inspectOn || subject?.id !== "quest:core") return false;
      if (!chamber.restore(() => events.onQuest({ type: "restored" }))) return false;
      sound.unlock();
      sound.cue("memory", chamber.coreCentre);
      return true;
    },
    setCyber(solved, known = true) {
      cyberSolved = [...solved];
      cyberKnown ||= known;
      for (const room of rooms.values()) {
        room.cyber?.setProgress(cyberSolved);
        if (cyberKnown) room.guard?.progress(cyberSolved);
      }
    },
    setCasino(view) {
      casinoView = view;
      for (const room of rooms.values()) room.casino?.show(view);
    },
    setTable(game) {
      if (table === game) return;
      // A piece in hand goes back where it was taken, without telling anyone: the table it belonged to is left.
      endDrag("cancel");
      table = game;
      tableLook = "table";
      tableFramed = "";
      // A movement key held when the table opened would otherwise stay held: its keyup is the page's no more than its keydown.
      keys.clear();
      // The other table's light goes out with it.
      hoverControl(null);
      if (!game) canvas.style.cursor = "grab";
    },
    diceTable(command) {
      // A throw leaves the rest; the room says when the dice land (with reduced motion, inside the command itself).
      if (command.type === "throw") tableLanded = false;
      for (const room of rooms.values()) room.casino?.dice.command(command);
      // A throw refused by the table (faces it cannot show) leaves the dice as they were: read them back.
      if (command.type === "throw") tableLanded = [...rooms.values()].every((room) => room.casino?.dice.landed() ?? true);
    },
    rouletteTable(command) {
      // A spin leaves the rest; the room says when the ball lands (with reduced motion, inside the command itself).
      if (command.type === "spin") tableLanded = false;
      for (const room of rooms.values()) room.casino?.roulette.command(command);
      // A spin refused by the table (a pocket it cannot land in) leaves the ball as it was: read it back.
      if (command.type === "spin") tableLanded = [...rooms.values()].every((room) => room.casino?.roulette.landed() ?? true);
    },
    jackpotTable(command) {
      // A pull leaves the rest; the room says when the reels stop (with reduced motion, inside the command itself).
      if (command.type === "pull") tableLanded = false;
      for (const room of rooms.values()) room.casino?.jackpot.command(command);
      // A pull the machine ignores (one already under way) leaves the reels as they were: read them back.
      if (command.type === "pull") tableLanded = [...rooms.values()].every((room) => room.casino?.jackpot.landed() ?? true);
    },
    pokerTable(command) {
      // An answer leaves the rest; the room says when the card has turned and the chips moved (with reduced motion,
      // inside the command itself).
      if (command.type === "answer") tableLanded = false;
      for (const room of rooms.values()) room.casino?.poker.command(command);
      // An answer the table ignores (no card on the felt, one already under way) leaves it as it was: read it back.
      if (command.type === "answer") tableLanded = [...rooms.values()].every((room) => room.casino?.poker.landed() ?? true);
    },
    tableFocus(on) {
      if (table) tableLook = on;
    },
    setReading(on) {
      if (reading === on) return;
      reading = on;
      keys.clear();
      if (on) {
        if (document.pointerLockElement === canvas) document.exitPointerLock();
      } else {
        requestLock();
      }
    },
    questSound(name) {
      sound.unlock();
      sound.cue(name);
    },
    setPanel(right, bottom) {
      panelGoal.right = right;
      panelGoal.bottom = bottom;
      // Nothing is being examined: no view to keep steady.
      if (blend === 0) Object.assign(panel, panelGoal);
    },
    setSaved(ids, animate) {
      const fresh = ids.filter((id) => !savedIds.includes(id));
      savedIds = [...ids];
      rotunda.overview.setSaved(ids);
      for (const room of rooms.values()) setRestored(room, ids, animate);
      if (animate && fresh.length > 0) {
        // The sound comes from the display case that has just come back to life.
        const station = area.stations.find((s) => fresh.includes(s.id));
        const every = content.exhibits.filter((e) => e.kind === "futur").every((e) => ids.includes(e.id));
        sound.cue(every ? "complete" : "restore", station?.centre);
      }
    },
    step(count) {
      for (let i = 0; i < count; i += 1) update(1 / 60);
      draw();
    },
    show(id) {
      const exhibit = content.exhibits.find((e) => e.id === id);
      const room = exhibit ? roomArea(exhibit.room) : null;
      const station = room?.stations.find((s) => s.id === id);
      if (!room || !station) return false;
      inspectOn = false;
      blend = 0;
      subject = null;
      if (area !== room) enter(room, rotunda.id);
      // Stand in front of the case: towards the aisle for the side cases, towards the door for the far ones.
      const c = station.centre;
      const side = Math.abs(c.x) > 3;
      position.set(side ? c.x - Math.sign(c.x) * 1.8 : c.x, EYE, side ? c.z : c.z + 1.8);
      yaw = Math.atan2(position.x - c.x, position.z - c.z);
      pitch = 0;
      startInspect(station);
      blend = 1;
      return true;
    },
    setDuoLink(link) {
      if (!link && area.arcade?.duo()) {
        area.arcade.stopDuo();
        if (arcadeOn) arcadeUpdate();
      }
      duoLink = link;
    },
    duo(action) {
      if (action === "solo") {
        retireDuo();
        if (arcadeOn) arcadeUpdate();
      } else if (action === "again") arcadePress();
      else if ("invite" in action) inviteDuo(action.invite);
      else acceptDuo(action.accept);
    },
    arcade(action) {
      if (action === "stop") stopArcade();
      else if (!arcadeOn) return;
      else if (action === "launch") arcadePress();
      else arcadePause(action === "pause");
    },
    state() {
      const game = area.arcade?.game();
      return {
        arcade:
          arcadeOn && game
            ? {
                ...area.arcade!.state()!,
                balls: game.mur.balls.map((b) => ({ x: round(b.x), y: round(b.y) })),
                paddle: round(game.mur.paddle.x + game.mur.paddle.w / 2),
                bricks: game.mur.bricks.filter((b) => b.alive).length,
              }
            : null,
        duo: (() => {
          const v = area.arcade?.duo()?.view();
          return v
            ? {
                role: v.role,
                screen: v.screen,
                // The match clock against this PC's own: two PCs on one machine must agree.
                clock: duoLink ? Math.round(duoLink.now() - Date.now()) : null,
                score: v.tally.score,
                lives: v.tally.lives,
                breaks: v.tally.breaks.length,
                balls: v.balls.map((b) => ({ id: b.id, x: round(b.x), y: round(b.y) })),
                paddles: v.paddles.map((p) => ({ name: p.name, x: round(p.x + p.w / 2) })),
              }
            : null;
        })(),
        area: area.id,
        x: round(position.x),
        z: round(position.z),
        seenX: round(position.x + (duoLink ? standSlot(duoLink.me) : 0) * easeInOut(arcadeK)),
        height: round(body.y),
        airborne: !body.grounded,
        yaw: round(yaw),
        pitch: round(pitch),
        nearby: nearby ? (nearby.kind === "exhibit" ? nearby.id : `${nearby.kind}:${"slug" in nearby ? nearby.slug : nearby.kind === "quest" ? nearby.id : nearby.kind === "desk" || nearby.kind === "access" ? nearby.id : nearby.kind === "verrou" ? nearby.lock : nearby.kind === "casino" ? nearby.id : nearby.kind === "archive" ? nearby.room : nearby.name}`) : null,
        fps,
        locked,
        mode: inspectOn ? (blend < 1 ? "entering" : "inspect") : blend > 0 ? "leaving" : "explore",
        speed: round(Math.hypot(velocity.x, velocity.z)),
        sprinting: pace > ((WALK + SPRINT) / 2) * speedFactor(coffee.energy),
        sliding: slide.on,
        surface: surfaceOf(heard),
        dust: dust.count(),
        fov: round(camera.fov),
        camera: { x: round(camera.position.x), y: round(camera.position.y), z: round(camera.position.z) },
        orbit: subject ? { distance: round(orbit.distance), azimuth: round(orbit.azimuth), elevation: round(orbit.elevation) } : null,
        inspecting: inspectOn && subject ? subject.id : null,
        overview: { open: mapOn, room: mapRoom, floor: mapFloor, reveal: round(rotunda.overview.reveal()) },
        light: { on: torch.lit(), mode: torch.mode(), beam: round(torch.level() * beamShown), uv: round(torch.uvLevel() * beamShown) },
        host: hall?.host.probe() ?? null,
        access: { phase: access.phase, badge: access.badge, away: round(accessAway) },
        badge: {
          step: badgeStep,
          carried: hand.carried(),
          worn: worn.worn(),
          doors: round(hall?.doorsOpen() ?? 0),
          talking,
          // The cards show the gold MVP card.
          mvp: shownFace()?.mvp === true,
        },
        cutscene: cutscene ? ("mvp" as const) : null,
        table: { game: table, landed: tableLanded, focus: tableLook },
        hand: { ready: hand.ready(), wanted: hand.wanted(), raised: round(hand.raised()) },
        quest: { steps: [...questSteps], reading, watching: Boolean(watch) },
        coffee: { phase: coffee.phase, energy: round(coffee.energy), cups: coffee.cups },
        snacks: { health: round(snacks.health), eaten: snacks.eaten },
      };
    },
    addLayer(layer) {
      layers.push(layer);
      scene.add(layer.group);
      return () => {
        const index = layers.indexOf(layer);
        if (index >= 0) layers.splice(index, 1);
        scene.remove(layer.group);
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("lostpointercapture", onLostCapture);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("wheel", onWheel);
      document.removeEventListener("pointerlockchange", onLockChange);
      document.removeEventListener("pointerlockerror", onLockError);
      document.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      sound.dispose();
      const release = (object: THREE.Object3D) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const material of materials) {
          (material as THREE.MeshStandardMaterial).map?.dispose();
          material.dispose();
        }
      };
      scene.traverse(release);
      hand.scene.traverse(release);
      environment.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
