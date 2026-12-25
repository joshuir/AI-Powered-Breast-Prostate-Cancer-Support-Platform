import { CANCERS } from "@/content/cancers";
import { EMERGENCIES, SYMPTOMS, URGENCY, type Answers, type Urgency } from "@/content/assessment";

/**
 * Fixed safety rules. They decide how urgent the advice is; the AI can explain but never lower it.
 * Pure functions with no database or network, so every rule is tested directly.
 */
export type Flag = { id: string; title: string; why: string; urgency: Urgency; cancers: string[]; cite: string[] };
export type RiskNote = { factor: string; explanation: string; cite: string[] };
export type Engine = {
  urgency: Urgency; flags: Flag[]; risks: RiskNote[];
  investigate: { slug: string; name: string; why: string }[];
  causes: { symptom: string; common: string[] }[];
  tests: string[]; specialists: string[]; nextSteps: string[]; watchFor: string[]; cite: string[];
  /** How closely the answers match published referral rules. Not a chance of having cancer. */
  confidence: { level: Confidence; label: string; meaning: string };
  limitations: string[];
};
export type Confidence = "strong" | "moderate" | "limited" | "none";
/** The rules follow these guidelines; they are cited on every result. */
export const METHOD_SOURCES = ["nice-ng12", "who-early-diagnosis"];
const CONFIDENCE: Record<Confidence, [string, string]> = {
  strong: ["Strong match to referral guidelines", "Your answers match signs that published guidelines say a doctor should check quickly. This is not a diagnosis: most people with these signs turn out to have a different cause."],
  moderate: ["Moderate match to referral guidelines", "Some of your answers are signs that guidelines say should be checked if they last or come back. Most have other causes."],
  limited: ["Limited match to referral guidelines", "Your answers only loosely match signs linked to cancer. A health worker can still check anything that worries you."],
  none: ["No match to referral guidelines", "Nothing you reported matches the warning signs we check for. This does not rule anything out."],
};

const SPECIALIST: Record<string, string> = {
  "breast-cancer": "Breast surgeon or breast clinic", "prostate-cancer": "Urologist", "cervical-cancer": "Gynaecologist", "womb-cancer": "Gynaecologist", "ovarian-cancer": "Gynaecologist", "vulval-cancer": "Gynaecologist",
  "lung-cancer": "Chest (respiratory) doctor", "bowel-cancer": "Gastroenterologist or colorectal surgeon", "stomach-cancer": "Gastroenterologist", "oesophageal-cancer": "Gastroenterologist", "liver-cancer": "Hepatologist or gastroenterologist", "pancreatic-cancer": "Gastroenterologist or pancreatic surgeon",
  "bladder-cancer": "Urologist", "kidney-cancer": "Urologist", "testicular-cancer": "Urologist", "penile-cancer": "Urologist", "mouth-cancer": "Ear, nose and throat (ENT) or maxillofacial surgeon", "laryngeal-cancer": "Ear, nose and throat (ENT) surgeon", "thyroid-cancer": "Endocrinologist or ENT surgeon",
  "melanoma": "Dermatologist", "non-melanoma-skin-cancer": "Dermatologist", "kaposi-sarcoma": "HIV clinic or dermatologist", "leukaemia": "Haematologist", "hodgkin-lymphoma": "Haematologist", "lymphoma-non-hodgkin": "Haematologist", "myeloma": "Haematologist",
  "bone-cancer": "Orthopaedic specialist", "soft-tissue-sarcoma": "Sarcoma specialist", "brain-tumours": "Neurologist", "childhood-cancers": "Paediatrician",
};
const SRC: Record<string, string[]> = Object.fromEntries(CANCERS.map((c) => [c.slug, c.src.slice(0, 2)]));
const NAME: Record<string, string> = Object.fromEntries(CANCERS.map((c) => [c.slug, c.name]));
const DIAG: Record<string, string[]> = Object.fromEntries(CANCERS.map((c) => [c.slug, c.diagnosis]));
const rank = (u: Urgency) => URGENCY[u].rank;
export const higher = (a: Urgency, b: Urgency): Urgency => (rank(a) >= rank(b) ? a : b);

export function decide(a: Answers): Engine {
  const has = (id: string) => a.symptoms.some((s) => s.id === id);
  const s = (id: string) => a.symptoms.find((x) => x.id === id);
  const long = (id: string) => ["month", "months"].includes(s(id)?.duration ?? "");
  const worse = (id: string) => Boolean(s(id)?.worse);
  const smoker = a.smoking !== "never", female = a.sex === "female", male = a.sex === "male";
  const flags: Flag[] = [];
  const add = (id: string, urgency: Urgency, title: string, why: string, cancers: string[]) =>
    flags.push({ id, title, why, urgency, cancers, cite: [...new Set(cancers.flatMap((c) => SRC[c] ?? []))] });

  if (a.emergencies.length) add("emergency", "EMERGENCY", "Signs that need emergency care", `You reported: ${a.emergencies.map((e) => EMERGENCIES.find((x) => x.id === e)?.label.toLowerCase()).filter(Boolean).join("; ")}. These need help now, whatever the cause.`, []);

  if (has("breast_lump")) add("breast_lump", a.age >= 30 ? "URGENT" : "SOON", "A new breast or armpit lump", "Any new lump should be examined by a health worker. Most breast lumps are not cancer, but only an examination and tests can tell.", ["breast-cancer"]);
  if (has("breast_change") || has("nipple_discharge")) add("breast_change", a.age >= 50 ? "URGENT" : "SOON", "Changes to the breast skin or nipple", "Skin dimpling, a nipple turning in or discharge should be checked.", ["breast-cancer"]);
  if (has("cough_blood")) add("cough_blood", a.age >= 40 || smoker ? "URGENT" : "SOON", "Coughing up blood", "Blood in what you cough up always needs a medical check, usually including a chest X-ray.", ["lung-cancer"]);
  if (has("cough") && long("cough")) add("cough", smoker && a.age >= 40 ? "URGENT" : "SOON", "A cough lasting more than three weeks", "A long-lasting cough should be checked, especially if you smoke or used to.", ["lung-cancer"]);
  if ((has("breathless") && long("breathless")) || (has("chest_pain") && long("chest_pain"))) add("chest", "SOON", "Breathlessness or chest pain that does not go away", "These have many causes, including heart and lung conditions, and should be checked.", ["lung-cancer"]);
  if (has("hoarse") && long("hoarse")) add("hoarse", a.age >= 45 ? "URGENT" : "SOON", "A hoarse voice for more than three weeks", "A voice change that lasts more than three weeks should be checked, often by looking at the voice box.", ["laryngeal-cancer"]);
  if (has("swallowing")) add("swallowing", "URGENT", "Difficulty swallowing", "Food sticking or trouble swallowing should be checked promptly, usually with an endoscopy.", ["oesophageal-cancer", "stomach-cancer"]);
  if (has("indigestion") && long("indigestion") && a.age >= 55) add("indigestion", has("weight_loss") ? "URGENT" : "SOON", "Long-lasting indigestion over the age of 55", "Indigestion that does not settle, especially with weight loss, may need an endoscopy.", ["stomach-cancer", "oesophageal-cancer"]);
  if (has("black_stool")) add("black_stool", "URGENT", "Black poo or vomiting blood", "This can mean bleeding in the stomach or gullet. If you feel faint or dizzy, it is an emergency.", ["stomach-cancer", "oesophageal-cancer"]);
  if (has("rectal_bleeding")) add("rectal_bleeding", a.age >= 50 ? "URGENT" : "SOON", "Bleeding from the bottom or blood in your poo", "Piles are a common cause, but bleeding should be checked, especially over 50 or with a change in bowel habit.", ["bowel-cancer"]);
  if (has("bowel_change") && long("bowel_change")) add("bowel_change", a.age >= 60 ? "URGENT" : "SOON", "A change in bowel habit lasting more than three weeks", "A lasting change may need a stool test (FIT) or a colonoscopy.", ["bowel-cancer"]);
  if (has("jaundice")) add("jaundice", "URGENT", "Yellow skin or eyes (jaundice)", "Jaundice always needs prompt medical assessment and blood tests. Hepatitis and gallstones are common causes.", ["liver-cancer", "pancreatic-cancer"]);
  if (has("tummy_lump")) add("tummy_lump", "URGENT", "A lump in the tummy", "A new lump in the tummy should be examined and usually scanned.", ["bowel-cancer", "liver-cancer", "kidney-cancer", "ovarian-cancer"]);
  if ((has("bloating") && long("bloating")) || (has("tummy_pain") && long("tummy_pain"))) add("bloating", female && a.age >= 50 ? "URGENT" : "SOON", "Bloating or tummy pain most days for more than three weeks", female ? "In women, especially over 50, this can be a sign of ovarian cancer and a CA125 blood test and ultrasound may be offered." : "This should be checked by a health worker.", female ? ["ovarian-cancer", "bowel-cancer"] : ["bowel-cancer", "stomach-cancer"]);
  if (has("urine_blood")) add("urine_blood", a.age >= 45 ? "URGENT" : "SOON", "Blood in your urine", "Visible blood in urine should always be checked. Infections, stones and bilharzia are common causes.", ["bladder-cancer", "kidney-cancer"]);
  if (has("urine_flow") && male && a.age >= 50) add("urine_flow", "SOON", "Urinary changes over the age of 50", "These are usually caused by an enlarged prostate, but it is worth discussing a PSA test with a doctor.", ["prostate-cancer"]);
  if (has("postmeno_bleeding") && female) add("postmeno_bleeding", "URGENT", "Bleeding after the menopause", "Any bleeding after periods have stopped should be checked promptly, usually with an ultrasound.", ["womb-cancer", "cervical-cancer"]);
  if (has("vaginal_bleeding") && female) add("vaginal_bleeding", "SOON", "Bleeding between periods or after sex", "This should be checked, including a look at the cervix.", ["cervical-cancer"]);
  if (has("discharge") && long("discharge") && female) add("discharge", "SOON", "Unusual discharge for more than three weeks", "Most discharge is caused by infections that are easy to treat, but lasting discharge should be checked.", ["cervical-cancer"]);
  if (has("vulval") && long("vulval")) add("vulval", "SOON", "Long-lasting vulval itching, a lump or a sore", "This should be examined. Skin conditions are common causes.", ["vulval-cancer"]);
  if (has("testicle_lump")) add("testicle_lump", "URGENT", "A lump in a testicle", "A testicular lump should be examined and scanned promptly. Testicular cancer is very treatable.", ["testicular-cancer"]);
  if (has("penile_sore") && long("penile_sore")) add("penile_sore", "SOON", "A sore on the penis that has not healed", "A sore lasting more than four weeks should be examined.", ["penile-cancer"]);
  if ((has("mouth_ulcer") && long("mouth_ulcer")) || (has("mouth_patch") && long("mouth_patch"))) add("mouth", s("mouth_ulcer")?.duration === "months" || (smoker && a.alcohol === "heavy") ? "URGENT" : "SOON", "A mouth ulcer or patch lasting more than three weeks", "Mouth sores that do not heal should be checked by a doctor or dentist.", ["mouth-cancer"]);
  if (has("neck_lump") && (long("neck_lump") || worse("neck_lump"))) add("neck_lump", worse("neck_lump") ? "URGENT" : "SOON", "A lump in the neck", "A neck lump lasting more than three weeks, or getting bigger, should be examined.", ["thyroid-cancer", "mouth-cancer", "hodgkin-lymphoma"]);
  if (has("glands") && (long("glands") || has("night_sweats"))) add("glands", has("night_sweats") && has("weight_loss") ? "URGENT" : "SOON", "Swollen glands that have not gone down", "Glands usually swell with infections and settle within weeks. If they stay swollen, or come with sweats or weight loss, they should be checked.", ["hodgkin-lymphoma", "lymphoma-non-hodgkin"]);
  if (has("bruising") || has("infections")) add("blood", "URGENT", "Easy bruising or bleeding, or repeated infections", "These need a full blood count soon.", ["leukaemia"]);
  if (has("tiredness") && long("tiredness")) add("tiredness", "SOON", "Tiredness for more than three weeks", "A simple blood test can look for anaemia and other causes.", ["leukaemia", "bowel-cancer"]);
  if (has("mole") || has("dark_patch")) add("skin_pigment", worse("mole") || worse("dark_patch") ? "URGENT" : "SOON", "A changing mole or a new dark patch", "Changes in size, shape or colour, or a dark patch on the sole, palm or nail, should be looked at by a health worker.", ["melanoma"]);
  if (has("skin_sore") && long("skin_sore")) add("skin_sore", "SOON", "A skin sore that has not healed", "A sore lasting more than four weeks should be examined.", ["non-melanoma-skin-cancer", "melanoma"]);
  if (has("purple_patches")) add("purple_patches", a.conditions.includes("hiv") ? "URGENT" : "SOON", "Purple, red or brown patches", "These should be examined, and a small skin sample may be needed.", ["kaposi-sarcoma"]);
  if ((has("bone_pain") && (long("bone_pain") || worse("bone_pain"))) || (has("back_pain") && a.age >= 50 && (long("back_pain") || worse("back_pain")))) add("bone", has("weight_loss") || a.conditions.includes("previous_cancer") ? "URGENT" : "SOON", "Bone or back pain that is not settling", "Pain that wakes you at night or keeps getting worse should be checked.", ["myeloma", "bone-cancer", "prostate-cancer"]);
  if (has("soft_lump") && (long("soft_lump") || worse("soft_lump"))) add("soft_lump", worse("soft_lump") ? "URGENT" : "SOON", "A lump that is growing", "A lump that is growing, deep or larger than a golf ball should be scanned.", ["soft-tissue-sarcoma"]);
  if (has("vision") || has("personality") || (has("headache") && worse("headache"))) add("neuro", has("vision") || has("personality") ? "URGENT" : "SOON", "Headaches or changes in vision, speech or behaviour", "New neurological symptoms should be assessed by a doctor. Sudden changes are an emergency.", ["brain-tumours"]);
  if (has("weight_loss")) add("weight_loss", flags.some((f) => f.urgency !== "ROUTINE" && f.id !== "emergency") ? "URGENT" : "SOON", "Losing weight without trying", "Unexplained weight loss should be checked, particularly alongside other symptoms.", ["bowel-cancer", "lung-cancer", "pancreatic-cancer"]);
  if (a.conditions.includes("on_chemo") && has("night_sweats")) add("chemo_fever", "URGENT", "Fever during chemotherapy", "If your temperature is 38°C or higher during chemotherapy, treat it as an emergency and call your cancer team or 112 now.", []);

  let urgency: Urgency = "ROUTINE";
  for (const f of flags) urgency = higher(urgency, f.urgency);

  const risks: RiskNote[] = [];
  const r = (factor: string, explanation: string, cite: string[]) => risks.push({ factor, explanation, cite });
  if (a.smoking === "current") r("Smoking or chewing tobacco", "Tobacco causes many cancers, including lung, mouth, throat, oesophagus, bladder and pancreas. Stopping lowers the risk at any age.", ["who-tobacco"]);
  if (a.smoking === "former") r("Smoking in the past", "Risk falls after stopping but stays higher than for people who never smoked for some years.", ["who-tobacco"]);
  if (a.alcohol === "heavy") r("Drinking heavily", "Alcohol raises the risk of mouth, throat, oesophagus, liver, bowel and breast cancers.", ["who-alcohol"]);
  if (a.family.includes("breast_ovarian")) r("Breast or ovarian cancer in the family", "This can point to inherited genes such as BRCA1 and BRCA2. Ask about genetic counselling.", ["who-breast", "nhs-ovarian"]);
  if (a.family.includes("bowel")) r("Bowel or womb cancer in the family", "This can point to inherited conditions such as Lynch syndrome. Earlier bowel checks may be offered.", ["nhs-bowel"]);
  if (a.family.includes("prostate")) r("Prostate cancer in the family", "A father or brother with prostate cancer raises the risk. Talk to a doctor about PSA testing.", ["nci-p-psa"]);
  if (a.conditions.includes("hiv")) r("HIV", "HIV raises the risk of Kaposi sarcoma, lymphoma and cervical cancer. Taking HIV treatment every day lowers it.", ["who-hiv"]);
  if (a.conditions.includes("hep_b") || a.conditions.includes("hep_c")) r("Hepatitis B or C", "Long-term infection can lead to liver cancer. Regular liver checks and treatment lower the risk.", ["who-hepb", "who-hepc"]);
  if (a.conditions.includes("previous_cancer")) r("Cancer in the past", "New symptoms after cancer should be reported to your cancer team, who know your history.", ["nhs-cancer"]);
  if (a.conditions.includes("reflux")) r("Acid reflux for years", "Long-term reflux can change the lining of the oesophagus (Barrett's oesophagus).", ["nhs-oesophageal"]);
  if (a.conditions.includes("albinism")) r("Albinism", "Skin with little pigment is easily damaged by the sun. Regular skin checks and sun protection matter.", ["who-uv"]);
  if (a.conditions.includes("asbestos")) r("Work with asbestos or chemicals", "Some work exposures raise the risk of lung, bladder and other cancers.", ["nhs-lung", "nhs-bladder"]);
  if (a.age >= 50) r("Age 50 or over", "Most cancers become more common with age. This is why some screening starts around this age.", ["who-cancer"]);

  const order = [...new Set(flags.sort((x, y) => rank(y.urgency) - rank(x.urgency)).flatMap((f) => f.cancers))].slice(0, 4);
  const investigate = order.map((slug) => ({ slug, name: NAME[slug] ?? slug, why: flags.filter((f) => f.cancers.includes(slug)).map((f) => f.title.toLowerCase()).join(", ") }));
  const causes = a.symptoms.map((x) => SYMPTOMS.find((y) => y.id === x.id)).filter(Boolean).map((y) => ({ symptom: y!.label, common: y!.common }));
  const tests = [...new Set(order.flatMap((c) => DIAG[c] ?? []).filter((t) => !/biopsy|stage|spread|surgery|orchidectomy|confirm/i.test(t)))].slice(0, 6);
  const specialists = [...new Set(order.map((c) => SPECIALIST[c]).filter(Boolean))];
  const nextSteps = [URGENCY[urgency].when];
  if (urgency !== "EMERGENCY") {
    if (a.symptoms.length) nextSteps.push("Take this summary with you, and write down when each symptom started and whether it is changing.");
    if (specialists.length && rank(urgency) >= 1) nextSteps.push(`A doctor may refer you to a ${specialists[0].toLowerCase()} if tests are needed.`);
    if (a.conditions.includes("previous_cancer")) nextSteps.push("Tell your cancer team about any new symptom.");
    nextSteps.push("If anything gets suddenly worse, or you notice any of the emergency signs, get help straight away.");
  }
  const watchFor = EMERGENCIES.map((e) => e.label);
  // Confidence is how well the answers fit guideline criteria, lowered one step when answers are incomplete.
  const top = flags.reduce((m, f) => higher(m, f.urgency), "ROUTINE" as Urgency);
  let level: Confidence = !flags.length ? "none" : rank(top) >= rank("URGENT") ? "strong" : rank(top) >= rank("SOON") ? "moderate" : "limited";
  const gaps = (a.sex === "not_said" ? 1 : 0) + (a.symptoms.length && !a.story.trim() ? 1 : 0);
  if (gaps >= 2 && level === "strong") level = "moderate"; else if (gaps >= 2 && level === "moderate") level = "limited";
  const confidence = { level, label: CONFIDENCE[level][0], meaning: CONFIDENCE[level][1] };
  const limitations = [
    "It only knows what you told it. Nobody has examined you, and no tests have been done.",
    "It follows published referral guidelines written mostly from UK and global data, which may not fit every person or every health service in Ghana.",
    "Its rules are still waiting for approval by our clinicians.",
    "AI wording can contain mistakes. The urgency always comes from the fixed rules, never from the AI.",
    "Only a qualified doctor, with an examination and tests such as scans or a biopsy, can confirm or rule out cancer.",
  ];
  const cite = [...new Set([...flags.flatMap((f) => f.cite), ...risks.flatMap((x) => x.cite), ...METHOD_SOURCES])];
  return { urgency, flags, risks, investigate, causes, tests, specialists, nextSteps, watchFor, cite, confidence, limitations };
}
