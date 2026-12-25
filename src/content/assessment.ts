/**
 * The symptom check's questions and fixed safety rules. Shared by the browser form and the server.
 * The rules follow the general approach of suspected-cancer referral guidance: some symptoms always need
 * a prompt check, and age and duration change how soon. A clinician must approve these before real use.
 */
export const DURATIONS = [["days", "Less than a week"], ["weeks", "1 to 3 weeks"], ["month", "More than 3 weeks"], ["months", "More than 3 months"]] as const;
export type Duration = (typeof DURATIONS)[number][0];
export type Sex = "female" | "male" | "intersex" | "not_said";

export type Symptom = { id: string; label: string; area: string; female?: boolean; male?: boolean; common: string[]; cancers: string[] };
export const AREAS = ["Whole body", "Breast and chest", "Lungs and voice", "Mouth, throat and neck", "Stomach and bowel", "Urine and genitals", "Skin", "Bones and joints", "Head and nerves"] as const;

export const SYMPTOMS: Symptom[] = [
  { id: "weight_loss", label: "Losing weight without trying", area: "Whole body", common: ["stress or low mood", "an overactive thyroid", "diabetes", "infections such as TB or HIV"], cancers: ["bowel-cancer", "lung-cancer", "pancreatic-cancer", "stomach-cancer"] },
  { id: "tiredness", label: "Tiredness that does not get better with rest", area: "Whole body", common: ["poor sleep", "anaemia from low iron", "infections", "low mood"], cancers: ["leukaemia", "bowel-cancer"] },
  { id: "night_sweats", label: "Drenching night sweats or fevers", area: "Whole body", common: ["infections such as malaria or TB", "menopause", "some medicines"], cancers: ["hodgkin-lymphoma", "lymphoma-non-hodgkin", "leukaemia"] },
  { id: "bruising", label: "Bruising or bleeding easily (gums, nose)", area: "Whole body", common: ["blood-thinning medicines", "low platelets after an infection"], cancers: ["leukaemia"] },
  { id: "infections", label: "Infections that keep coming back", area: "Whole body", common: ["a weakened immune system from other illness", "diabetes"], cancers: ["leukaemia", "myeloma"] },
  { id: "glands", label: "A swollen gland in the neck, armpit or groin", area: "Whole body", common: ["a recent infection", "a dental problem"], cancers: ["hodgkin-lymphoma", "lymphoma-non-hodgkin", "breast-cancer"] },
  { id: "breast_lump", label: "A lump or thickening in the breast or armpit", area: "Breast and chest", common: ["a cyst", "a fibroadenoma (a harmless lump)", "changes with periods"], cancers: ["breast-cancer"] },
  { id: "breast_change", label: "Breast skin dimpling, redness, or a nipple that turns in", area: "Breast and chest", common: ["an infection (mastitis)", "a skin condition"], cancers: ["breast-cancer"] },
  { id: "nipple_discharge", label: "Discharge or blood from a nipple", area: "Breast and chest", common: ["a harmless duct growth", "hormone changes", "some medicines"], cancers: ["breast-cancer"] },
  { id: "cough", label: "A cough that will not go away", area: "Lungs and voice", common: ["a chest infection", "asthma", "acid reflux", "TB", "smoking"], cancers: ["lung-cancer"] },
  { id: "cough_blood", label: "Coughing up blood", area: "Lungs and voice", common: ["a chest infection", "TB", "bronchiectasis"], cancers: ["lung-cancer"] },
  { id: "breathless", label: "Getting short of breath more easily", area: "Lungs and voice", common: ["asthma", "heart problems", "anaemia", "a chest infection"], cancers: ["lung-cancer", "leukaemia"] },
  { id: "chest_pain", label: "Chest or shoulder pain that does not go away", area: "Lungs and voice", common: ["a muscle strain", "acid reflux", "heart problems"], cancers: ["lung-cancer"] },
  { id: "hoarse", label: "A hoarse or changed voice", area: "Lungs and voice", common: ["a cold or laryngitis", "overusing the voice", "acid reflux"], cancers: ["laryngeal-cancer", "thyroid-cancer", "lung-cancer"] },
  { id: "mouth_ulcer", label: "A mouth ulcer or sore that does not heal", area: "Mouth, throat and neck", common: ["an injury from teeth or dentures", "a viral infection"], cancers: ["mouth-cancer"] },
  { id: "mouth_patch", label: "A red or white patch in the mouth", area: "Mouth, throat and neck", common: ["a fungal infection (thrush)", "irritation from tobacco"], cancers: ["mouth-cancer"] },
  { id: "neck_lump", label: "A lump in the neck", area: "Mouth, throat and neck", common: ["a swollen gland from an infection", "a thyroid nodule (usually harmless)", "a cyst"], cancers: ["thyroid-cancer", "mouth-cancer", "hodgkin-lymphoma"] },
  { id: "swallowing", label: "Difficulty swallowing or food sticking", area: "Mouth, throat and neck", common: ["acid reflux", "a narrowing from scarring", "anxiety"], cancers: ["oesophageal-cancer", "stomach-cancer", "mouth-cancer"] },
  { id: "indigestion", label: "Indigestion or heartburn most days", area: "Stomach and bowel", common: ["acid reflux", "a stomach ulcer", "Helicobacter pylori infection"], cancers: ["stomach-cancer", "oesophageal-cancer"] },
  { id: "tummy_pain", label: "Pain in the tummy that keeps coming back", area: "Stomach and bowel", common: ["irritable bowel syndrome", "gallstones", "a stomach ulcer", "infections"], cancers: ["bowel-cancer", "pancreatic-cancer", "ovarian-cancer", "stomach-cancer"] },
  { id: "bloating", label: "Feeling bloated or full quickly, most days", area: "Stomach and bowel", common: ["irritable bowel syndrome", "constipation", "food intolerance"], cancers: ["ovarian-cancer", "stomach-cancer"] },
  { id: "bowel_change", label: "A change in bowel habit (looser poo or constipation)", area: "Stomach and bowel", common: ["a change in diet", "an infection", "irritable bowel syndrome", "medicines"], cancers: ["bowel-cancer"] },
  { id: "rectal_bleeding", label: "Blood in your poo or bleeding from the bottom", area: "Stomach and bowel", common: ["piles (haemorrhoids)", "a small tear (anal fissure)"], cancers: ["bowel-cancer"] },
  { id: "black_stool", label: "Black, sticky poo or vomiting blood", area: "Stomach and bowel", common: ["a bleeding stomach ulcer", "iron tablets (black poo without vomiting)"], cancers: ["stomach-cancer", "oesophageal-cancer"] },
  { id: "jaundice", label: "Yellow skin or yellow eyes", area: "Stomach and bowel", common: ["hepatitis", "gallstones", "malaria or sickle cell crises"], cancers: ["liver-cancer", "pancreatic-cancer"] },
  { id: "tummy_lump", label: "A lump or swelling in the tummy", area: "Stomach and bowel", common: ["a hernia", "constipation", "fibroids (in women)"], cancers: ["bowel-cancer", "liver-cancer", "ovarian-cancer", "kidney-cancer"] },
  { id: "urine_blood", label: "Blood in your urine", area: "Urine and genitals", common: ["a urine infection", "kidney stones", "schistosomiasis (bilharzia)", "heavy exercise"], cancers: ["bladder-cancer", "kidney-cancer", "prostate-cancer"] },
  { id: "urine_flow", label: "Weak flow, straining, or passing urine often at night", area: "Urine and genitals", male: true, common: ["an enlarged prostate (BPH)", "a urine infection", "drinking a lot in the evening"], cancers: ["prostate-cancer"] },
  { id: "vaginal_bleeding", label: "Bleeding between periods or after sex", area: "Urine and genitals", female: true, common: ["hormonal contraception", "an infection", "a cervical polyp"], cancers: ["cervical-cancer", "womb-cancer"] },
  { id: "postmeno_bleeding", label: "Any vaginal bleeding after your periods have stopped (menopause)", area: "Urine and genitals", female: true, common: ["thinning of the vaginal lining", "hormone therapy", "a polyp"], cancers: ["womb-cancer", "cervical-cancer"] },
  { id: "discharge", label: "Unusual or smelly vaginal discharge", area: "Urine and genitals", female: true, common: ["an infection such as thrush or bacterial vaginosis", "a sexually transmitted infection"], cancers: ["cervical-cancer"] },
  { id: "vulval", label: "Long-lasting itching, a lump or a sore on the vulva", area: "Urine and genitals", female: true, common: ["thrush", "eczema", "lichen sclerosus"], cancers: ["vulval-cancer"] },
  { id: "testicle_lump", label: "A lump or swelling in a testicle", area: "Urine and genitals", male: true, common: ["a cyst", "fluid around the testicle (hydrocele)", "an infection"], cancers: ["testicular-cancer"] },
  { id: "penile_sore", label: "A sore, growth or bleeding on the penis", area: "Urine and genitals", male: true, common: ["an infection", "a sexually transmitted infection"], cancers: ["penile-cancer"] },
  { id: "mole", label: "A new mole, or a mole that changes size, shape or colour", area: "Skin", common: ["a harmless new mole", "a seborrhoeic keratosis (harmless growth)"], cancers: ["melanoma"] },
  { id: "dark_patch", label: "A dark patch on the sole, palm, or a dark streak under a nail", area: "Skin", common: ["a bruise", "a harmless pigment change"], cancers: ["melanoma"] },
  { id: "skin_sore", label: "A skin sore or lump that does not heal", area: "Skin", common: ["an infection", "a slow-healing wound"], cancers: ["non-melanoma-skin-cancer", "melanoma"] },
  { id: "purple_patches", label: "Purple, red or brown patches on the skin or in the mouth", area: "Skin", common: ["bruising", "a skin infection"], cancers: ["kaposi-sarcoma"] },
  { id: "bone_pain", label: "Bone pain, especially at night", area: "Bones and joints", common: ["an injury", "arthritis", "sickle cell disease"], cancers: ["bone-cancer", "myeloma", "prostate-cancer", "breast-cancer"] },
  { id: "back_pain", label: "Back pain that is new or getting worse", area: "Bones and joints", common: ["a muscle strain", "a slipped disc", "posture"], cancers: ["myeloma", "pancreatic-cancer", "prostate-cancer"] },
  { id: "soft_lump", label: "A lump in a muscle or under the skin that is growing", area: "Bones and joints", common: ["a lipoma (fatty lump)", "a cyst"], cancers: ["soft-tissue-sarcoma"] },
  { id: "headache", label: "New headaches that are getting worse, or worse in the morning", area: "Head and nerves", common: ["tension headaches", "migraine", "high blood pressure", "sinus problems"], cancers: ["brain-tumours"] },
  { id: "vision", label: "Changes in vision, speech or balance", area: "Head and nerves", common: ["migraine", "an eye problem", "an inner ear problem"], cancers: ["brain-tumours"] },
  { id: "personality", label: "Changes in memory, behaviour or personality", area: "Head and nerves", common: ["low mood", "an infection", "dementia in older people"], cancers: ["brain-tumours"] },
];

/** Asked of everyone, every time. Any yes means call for help now. */
export const EMERGENCIES = [
  { id: "e_breath", label: "Severe difficulty breathing" },
  { id: "e_blood", label: "Coughing up or vomiting a lot of blood, or black tarry poo with dizziness" },
  { id: "e_chest", label: "Crushing chest pain" },
  { id: "e_stroke", label: "Sudden weakness or numbness on one side, slurred speech or confusion" },
  { id: "e_spine", label: "New back pain with weak or numb legs, or loss of bladder or bowel control" },
  { id: "e_fever_chemo", label: "A temperature of 38°C or more while having chemotherapy" },
  { id: "e_bleed", label: "Bleeding that will not stop" },
  { id: "e_seizure", label: "A first seizure (fit)" },
] as const;

export const RISKS = {
  smoking: [["never", "Never smoked"], ["former", "Used to smoke"], ["current", "Smoke or chew tobacco now"]],
  alcohol: [["none", "No alcohol"], ["some", "Sometimes"], ["heavy", "More than 14 drinks a week"]],
  family: [["breast_ovarian", "Breast or ovarian cancer"], ["bowel", "Bowel or womb cancer"], ["prostate", "Prostate cancer"], ["other", "Another cancer"]],
  conditions: [["hiv", "HIV"], ["hep_b", "Hepatitis B"], ["hep_c", "Hepatitis C"], ["previous_cancer", "Cancer in the past"], ["on_chemo", "Having chemotherapy now"], ["reflux", "Acid reflux for years"], ["albinism", "Albinism"], ["asbestos", "Work with asbestos or chemicals"]],
} as const;

export type Answers = {
  age: number; sex: Sex; menopause?: boolean;
  symptoms: { id: string; duration: Duration; worse: boolean }[];
  emergencies: string[];
  smoking: "never" | "former" | "current"; alcohol: "none" | "some" | "heavy";
  family: string[]; conditions: string[];
  story: string; // the person's own words, optional
};

export type Urgency = "EMERGENCY" | "URGENT" | "SOON" | "ROUTINE";
export const URGENCY: Record<Urgency, { label: string; when: string; rank: number }> = {
  EMERGENCY: { label: "Get emergency help now", when: "Call 112 or go to the nearest emergency department now. Do not wait for an online reply.", rank: 3 },
  URGENT: { label: "See a doctor within days", when: "Book an appointment with a doctor this week, and ask whether you need an urgent referral to a specialist.", rank: 2 },
  SOON: { label: "See a health worker soon", when: "Book an appointment in the next two weeks, and sooner if things get worse.", rank: 1 },
  ROUTINE: { label: "Mention it at your next check-up", when: "Nothing you described needs a fast appointment. See a health worker if it lasts more than three weeks, gets worse or worries you.", rank: 0 },
};
