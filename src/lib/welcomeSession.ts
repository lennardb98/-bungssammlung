/** Beispiel-Einheit auf der Startseite. Gezeichnet wird sie von der App, wie jede andere Übung. */
const RED = "#ef4444", BLUE = "#3b82f6", YELLOW = "#facc15";
type Point = [x: number, y: number];

const player = (color: string, label: string, [x, y]: Point) => ({ type: "player", color, label, x, y });
const ball = ([x, y]: Point) => ({ type: "ball", x, y });
const goal = ([x, y]: Point, rotation: number, variant = "mini") => ({ type: "goal", x, y, rotation, variant });
const line = (from: Point, to: Point, extra: object) => ({ type: "line", points: [from, to].map(([x, y]) => ({ x, y })), color: "#000000", ...extra });
const pass = (from: Point, to: Point) => line(from, to, { hasArrow: true });
const run = (from: Point, to: Point) => line(from, to, { hasArrow: true, dashed: true });
const dribble = (from: Point, to: Point) => line(from, to, { hasArrow: true, variant: "dribble" });
const area = (from: Point, to: Point) => line(from, to, { shapeType: "rect" });
export interface WelcomeDrawing { fieldType: string; elements: any[] }
const drawing = (fieldType: string, elements: object[]): WelcomeDrawing => ({ fieldType, elements });

/** Trainingsteile in drei Grünstufen. Sobald TRAINING_CONTENT in trainingContent.ts sie hat, von dort nehmen. */
export const WELCOME_SESSION = [
  {
    id: "aufwaermen", from: 18 * 60, minutes: 15, part: "Aufwärmen", color: "bg-emerald-300",
    name: "5 gegen 3 im Rechteck",
    text: "Rot spielt auf Ballbesitz. Erobert Blau den Ball, tauscht der Spieler, der ihn verloren hat.",
    alt: "Fünf rote Spieler passen sich im Rechteck um drei blaue herum den Ball zu.",
    picture: drawing("empty", [
      area([200, 170], [600, 430]),
      pass([232, 300], [382, 197]), pass([412, 190], [560, 285]), pass([560, 315], [415, 408]),
      player(RED, "1", [212, 300]), player(RED, "2", [400, 182]), player(RED, "3", [588, 300]), player(RED, "4", [400, 418]), player(RED, "5", [400, 300]),
      player(BLUE, "1", [310, 285]), player(BLUE, "2", [455, 250]), player(BLUE, "3", [460, 350]), ball([236, 312]),
    ]),
  },
  {
    id: "ueben", from: 18 * 60 + 15, minutes: 25, part: "Üben", color: "bg-emerald-600",
    name: "Flanke nach Spielverlagerung",
    text: "Die 6 verlagert auf die 7. Die 7 geht bis zur Grundlinie, 9 und 11 laufen ein.",
    alt: "Die 6 passt nach außen auf die 7, die 7 dribbelt zur Grundlinie und flankt, 9 und 11 laufen in den Strafraum.",
    picture: drawing("half-top", [
      goal([400, 78], 0, "7m"), player(YELLOW, "1", [400, 105]), player(BLUE, "4", [380, 200]),
      player(RED, "6", [360, 440]), player(RED, "7", [640, 300]), player(RED, "9", [440, 330]), player(RED, "11", [230, 300]), ball([378, 430]),
      pass([385, 425], [622, 312]), dribble([645, 282], [650, 150]), pass([636, 142], [450, 175]),
      run([438, 312], [430, 190]), run([240, 284], [335, 170]),
    ]),
  },
  {
    id: "spielen", from: 18 * 60 + 40, minutes: 30, part: "Spielen", color: "bg-emerald-900",
    name: "2 gegen 2 auf vier Minitore",
    text: "Jedes Team greift zwei Tore an. Ist eins zu, schnell auf das andere.",
    alt: "Zwei rote gegen zwei blaue Spieler in einem Feld mit je zwei Minitoren auf beiden Seiten.",
    picture: drawing("empty", [
      area([190, 170], [610, 430]),
      goal([190, 235], -90), goal([190, 365], -90), goal([610, 235], 90), goal([610, 365], 90),
      player(RED, "1", [270, 365]), player(RED, "2", [330, 220]), player(BLUE, "1", [440, 330]), player(BLUE, "2", [500, 235]), ball([290, 356]),
      dribble([300, 350], [408, 300]), run([345, 215], [470, 190]), run([486, 243], [430, 285]),
    ]),
  },
];

/** Minuten seit Mitternacht als Uhrzeit, z. B. 1095 → „18:15“ */
export const clock = (minutes: number): string => {
  const m = Math.floor(minutes);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
