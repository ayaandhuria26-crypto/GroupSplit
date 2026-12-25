import { NEXT_SLIDE } from "@/backend/google/slidesText";
import type { FileKind } from "@/middle/files/rules";
import type { Person } from "./story";
import { moved, pasted, removed, reworded, typed, type Step } from "./typing";

// The three files of the made-up project, and who did what in them. The facts
// are real: they come from the sources that "Measurements and sources" lists.
// The two streets and their numbers are made up.

export type DemoFile = {
  title: string;
  kind: FileKind;
  linked: { day: number; time: string; by: Person };
  // What was in it when it was linked, which is nobody's work.
  start: string;
  steps: Step[];
  // A stretch that wasn't tracked. The step at its end holds everything from it.
  gap?: { day: number; from: string; to: string };
};

const REPORT: DemoFile = {
  title: "Why cities get hotter (report)",
  kind: "document",
  linked: { day: 1, time: "13:25", by: "hannah" },
  start: `Why cities get hotter than the countryside
Our question: why is a city warmer than the land around it, and how much can trees help?`,
  steps: [
    typed(2, "15:32", ["hannah"], `What a heat island is
Walk out of a park onto a wide street on a summer evening, and you can feel the air get warmer within a few steps. Scientists call this a heat island, because the city sits like a warm island in a sea of cooler fields.
The US Environmental Protection Agency (EPA) says that cities in the United States are about 1 to 7 degrees Fahrenheit warmer than the land around them during the day, and about 2 to 5 degrees warmer at night.
People noticed this long ago. About 200 years ago a man called Luke Howard wrote down the temperature near London every day for years. The nights in the city turned out to be almost 4 degrees warmer than the nights in the country.`),

    typed(3, "15:20", ["hannah"], `What makes a city hot
Three things work together. First, roads, walls and roofs are dark and heavy. They soak up sunlight all day and let the heat out slowly, so the city stays warm long after sunset.
Second, there are fewer plants. A field uses much of the sun’s energy to turn water into vapor, and that keeps the air cool. In a city the rain runs into the drains, so there is little water left for that.
Third, a city makes heat of its own. Cars, buses and kitchens all give off warmth, and tall buildings slow down the wind that could carry it away.`),

    typed(3, "16:41", ["owen"], `How trees help
A tree cools a street in two ways. The first one is shade. Leaves catch the sunlight before it reaches the ground, so the pavement never gets a chance to heat up. The EPA says that shaded surfaces can be 20 to 45 degrees cooler than unshaded ones at their hottest.
Some people say we can just use more air conditioning. An air conditioner cools a room by moving the heat outside, so the street gets warmer while the room gets cooler. It also needs a lot of electricity, most of all on hot days, when everyone turns it on at the same time. So it helps one room and makes the problem worse.`),

    typed(5, "15:48", ["hannah", "mateo"], `Why it matters
When it stays hot at night, people sleep badly and their bodies can’t recover from the day. Small children, older people and people who work outside feel it first.`, "Third, a city makes heat"),

    typed(6, "15:34", ["mateo"], `Two streets near our school
In September our class measured two streets on four sunny afternoons. Market Street has shops on both sides and three small trees. Linden Street is two blocks away and has big trees all along it.
The pavement was 96 degrees on Market Street and 79 degrees on Linden Street, on average. The air was only 2 degrees cooler on Linden Street, because the wind mixes the air of both streets.`),

    pasted(6, "16:20", ["robin"], `What a city can do
Trees are the best known answer, but they are not the only one. These four ideas already work in real cities.
Plant street trees where people walk and wait, for example at bus stops and in front of schools. Young trees need water and care in the first years, so planting them is only half of the work.
Paint flat roofs white, or cover them with plants. A light roof sends more sunlight back into the sky, and a roof with plants cools the air like a small meadow.
Use lighter pavement, or pavement that lets rain soak into the ground. Then the street heats up less, and there is water left to cool it.
Keep the green places that are already there. A park is cooler than the streets around it, and some of that cool air drifts into the next blocks.
None of this is quick. A tree that is planted today needs ten years or more before it gives real shade, so the best time to start is now.`),

    removed(7, "15:12", ["hannah"], "Some people say"),
    moved(7, "15:16", ["hannah"], { from: "Two streets near", to: "The pavement was", above: "How trees help" }),
    typed(7, "15:22", ["hannah"], `What we learned
A city is hot because of the way it is built, and that means it can be built differently. Two streets with the same sun were 17 degrees apart, and the biggest difference between them is a row of trees. Trees are slow and they need care, but once they are big, they cool the street every single summer.`),

    typed(8, "16:36", ["owen"], `The second way is called evapotranspiration. Roots pull water out of the soil, and the leaves let it out into the air as vapor. That takes energy, and the energy comes from the warm air around the tree. It works a bit like sweat on your skin.`, "A tree cools a street"),

    reworded(9, "15:44", ["mateo"], "almost 4 degrees warmer", "3.7 degrees warmer"),
    reworded(9, "15:52", ["robin"], "The pavement was 96", "At 3:30 PM the pavement was 96"),
    reworded(9, "16:04", ["hannah"], "like sweat on your skin", "like sweat cooling your skin"),
  ],
};

const MEASUREMENTS: DemoFile = {
  title: "Measurements and sources",
  kind: "document",
  linked: { day: 1, time: "13:27", by: "hannah" },
  start: "Measurements and sources",
  steps: [
    typed(2, "15:46", ["hannah"], `Sources
US Environmental Protection Agency (EPA): Learn About Heat Island Effects
US Environmental Protection Agency (EPA): Using Trees and Vegetation to Reduce Heat Islands
Luke Howard: The Climate of London, 1818 to 1820
Our own measurements from September`),

    typed(2, "16:10", ["mateo"], `What we measured
Two streets near school, on four sunny afternoons in September, always at 3:30 PM. One person held the thermometer in the air and one person pointed the infrared thermometer at the pavement.`, "Measurements and sources"),

    typed(2, "19:05", ["robin"], `How we chose the streets
We picked two streets that are alike in everything but trees. Both have two lanes and run north to south, so the sun hits them at the same angle.`, "Two streets near school"),

    typed(4, "16:02", ["mateo"], `Pavement, in degrees Fahrenheit
Day 1: Market Street 97, Linden Street 80
Day 2: Market Street 94, Linden Street 78
Day 3: Market Street 99, Linden Street 81
Day 4: Market Street 94, Linden Street 77
Average: Market Street 96, Linden Street 79
Air, average of the four days
Market Street 84, Linden Street 82`, "We picked two streets"),

    typed(8, "16:52", ["owen"], `What could be wrong with our numbers
Four days is not much. We also measured only in the afternoon, and a heat island is strongest after sunset. With more time we would measure again at 9 PM.`, "Market Street 84"),
  ],
};

const SLIDES: DemoFile = {
  title: "Heat island talk",
  kind: "presentation",
  linked: { day: 4, time: "16:30", by: "mateo" },
  start: "Why cities get hotter",
  steps: [
    typed(4, "16:36", ["mateo"], `${NEXT_SLIDE}
What is a heat island?
A city is warmer than the land around it
1 to 7 degrees by day, 2 to 5 degrees at night
First measured in London 200 years ago`),

    pasted(5, "17:12", ["mateo"], `${NEXT_SLIDE}
Where the heat comes from
Dark roads and roofs soak up the sun
Fewer plants, so less water turns into vapor
Cars and buses add heat of their own`),

    typed(6, "16:02", ["mateo"], `${NEXT_SLIDE}
Two streets, two blocks apart
Market Street: 96 degrees on the pavement
Linden Street: 79 degrees on the pavement
Same sun, same time, 17 degrees apart`),

    typed(8, "17:05", ["owen"], `${NEXT_SLIDE}
How trees help
Shade: the sun never reaches the pavement
Water: leaves let out vapor, and that cools the air`),

    typed(9, "15:36", ["owen"], "A big tree does both, all summer long", "Water: leaves let out"),

    typed(9, "15:58", ["robin"], `${NEXT_SLIDE}
What we would do first
Trees at bus stops and in front of schools
White roofs on the big flat buildings`),

    typed(9, "16:20", ["mateo"], `${NEXT_SLIDE}
Any questions?`),
  ],
  gap: { day: 5, from: "15:04", to: "17:12" },
};

export const FILES = [REPORT, MEASUREMENTS, SLIDES];
