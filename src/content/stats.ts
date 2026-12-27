/**
 * Cancer in numbers: GLOBOCAN 2024 estimates, version 1.0, from the International Agency for Research on Cancer (IARC).
 * Copied from the three IARC fact sheets below and read on 27 December 2026. When IARC publishes a new release,
 * replace the numbers here and the year in STATS. Never mix releases.
 */
export const STATS = { year: 2024, release: "GLOBOCAN 2024, version 1.0", by: "International Agency for Research on Cancer", read: "2026-12-27" };
export const PLACES = { ghana: "Ghana", africa: "Africa", world: "The world" } as const;
export type Place = keyof typeof PLACES;
export const STAT_SOURCE: Record<Place, string> = { ghana: "iarc-ghana", africa: "iarc-africa", world: "iarc-world" };
/** [new cases, deaths, people alive within five years of diagnosis] */
type N = [number, number, number];
export type Site = { name: string; slug: string | null; sex?: "women" | "men" } & Record<Place, N>;
export const ALL: Record<Place, N> = { ghana: [27260, 17662, 56295], africa: [1216350, 726856, 2454199], world: [20636441, 9762507, 54244091] };
const s = (name: string, slug: string | null, ghana: N, africa: N, world: N, sex?: Site["sex"]): Site => ({ name, slug, ghana, africa, world, sex });
export const SITES: Site[] = [
  s("Breast", "breast-cancer", [5487, 2695, 12431], [225643, 100070, 491878], [2434087, 693660, 8162335]),
  s("Cervix", "cervical-cancer", [3740, 2324, 9926], [124627, 73397, 305419], [604196, 279583, 1923050], "women"),
  s("Liver", "liver-cancer", [2975, 2640, 4272], [69307, 62167, 97965], [843045, 732489, 1130467]),
  s("Prostate", "prostate-cancer", [2817, 1784, 4750], [111533, 61796, 180186], [1546112, 419849, 5180908], "men"),
  s("Ovary", "ovarian-cancer", [1268, 856, 2789], [25894, 17480, 54279], [330731, 203850, 902175], "women"),
  s("Non-Hodgkin lymphoma", "lymphoma-non-hodgkin", [1115, 545, 2716], [46502, 21802, 110820], [562793, 234903, 1721285]),
  s("Stomach", "stomach-cancer", [1061, 926, 1639], [33234, 26218, 51254], [980286, 641554, 1678747]),
  s("Bowel", "bowel-cancer", [1044, 593, 2209], [77464, 40611, 159202], [2041007, 917895, 5909291]),
  s("Lung", "lung-cancer", [660, 597, 949], [47006, 41045, 65158], [2637005, 1861839, 3568718]),
  s("Bladder", "bladder-cancer", [629, 385, 1377], [33477, 18626, 77090], [635264, 227626, 1978407]),
  s("Womb", "womb-cancer", [617, 320, 1529], [16516, 7072, 40471], [434620, 100680, 1469143], "women"),
  s("Pancreas", "pancreatic-cancer", [509, 505, 561], [20863, 19927, 24571], [531318, 490786, 511868]),
  s("Leukaemia", "leukaemia", [338, 225, 780], [31899, 21340, 77293], [495113, 292234, 1488016]),
  s("Larynx", "laryngeal-cancer", [290, 177, 636], [11987, 7964, 25946], [193937, 96619, 549366]),
  s("Lip and mouth", "mouth-cancer", [268, 167, 570], [15364, 9159, 31344], [452205, 194108, 1157236]),
  s("Brain and nervous system", "brain-tumours", [249, 224, 649], [20191, 17799, 54836], [324095, 248964, 1178288]),
  s("Oesophagus", "oesophageal-cancer", [208, 208, 301], [32698, 29311, 47982], [494320, 441994, 690059]),
  s("Hodgkin lymphoma", "hodgkin-lymphoma", [174, 53, 490], [10262, 2674, 27966], [84495, 19515, 295417]),
  s("Kidney", "kidney-cancer", [171, 84, 348], [15761, 6578, 42028], [442570, 144871, 1402025]),
  s("Myeloma", "myeloma", [151, 111, 313], [9681, 7035, 20773], [196157, 119029, 554606]),
  s("Nasopharynx", null, [147, 81, 355], [12371, 6652, 29607], [119750, 62060, 356884]),
  s("Thyroid", "thyroid-cancer", [133, 32, 359], [20825, 3429, 56205], [959281, 48070, 3367749]),
  s("Salivary glands", null, [123, 66, 305], [5449, 2832, 12585], [55229, 20707, 168818]),
  s("Kaposi sarcoma", "kaposi-sarcoma", [104, 43, 226], [22536, 8954, 35517], [34230, 10727, 67896]),
  s("Oropharynx", null, [100, 58, 219], [3127, 1899, 6569], [107887, 51823, 313650]),
  s("Vulva", "vulval-cancer", [90, 48, 209], [7424, 3104, 15793], [48894, 18868, 141121], "women"),
  s("Melanoma of the skin", "melanoma", [50, 24, 133], [7907, 2664, 20941], [337969, 58398, 1309107]),
  s("Gallbladder", null, [37, 30, 60], [5077, 4245, 7580], [126384, 92029, 175967]),
  s("Penis", "penile-cancer", [35, 16, 85], [2596, 970, 5601], [34765, 12346, 99471], "men"),
  s("Testicle", "testicular-cancer", [33, 10, 106], [2998, 755, 8953], [70714, 9240, 291496], "men"),
];
export const siteOf = (slug: string) => SITES.find((x) => x.slug === slug) ?? null;
/** Deaths for every 100 new cases in the same year. A rough comparison between places. It is not a survival rate. */
export const deathsPer100 = ([cases, deaths]: N) => Math.round((deaths / cases) * 100);
export const share = (n: N, all: N) => (n[0] / all[0]) * 100;
export const num = (n: number) => n.toLocaleString("en-GB");
export const rankIn = (site: Site, p: Place) => [...SITES].sort((a, b) => b[p][0] - a[p][0]).indexOf(site) + 1;
