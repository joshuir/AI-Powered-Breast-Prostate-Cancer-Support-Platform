import { Atom, Baby, Bone, Brain, BowlFood, Drop, Flask, GenderIntersex, HandPalm, Heartbeat, Smiley, Wind, Dna } from "@phosphor-icons/react/dist/ssr";

/** One icon per body system, used in the encyclopaedia. Works in server and client components. */
const MAP: Record<string, typeof Atom> = {
  Breast: Heartbeat, Reproductive: GenderIntersex, Digestive: BowlFood, "Lungs and chest": Wind, Urinary: Drop, Skin: HandPalm,
  "Head and neck": Smiley, "Blood and lymph": Drop, "Brain and nerves": Brain, "Bones and soft tissue": Bone, "Hormone glands": Flask, Children: Baby, General: Dna,
};
export function SystemIcon({ system, className = "size-5" }: { system: string; className?: string }) {
  const I = MAP[system] ?? Atom;
  return <I weight="duotone" className={className} aria-hidden />;
}
