/**
 * Cancer treatment centres in Ghana. Ghana has three radiotherapy centres: Korle Bu and Komfo Anokye
 * (public) and Sweden Ghana Medical Centre (private) (Scott et al. 2022, PMC9372791). The regional
 * teaching hospitals are listed as referral hospitals without claims about their cancer services.
 * Coordinates are for the town, so distances are approximate. Check details with the hospital.
 */
export type Centre = { name: string; town: string; region: string; kind: "Public" | "Private"; services: string[]; lat: number; lng: number; website?: string; cancerCare: boolean };
const ACCRA = { lat: 5.6037, lng: -0.187 }, KUMASI = { lat: 6.6885, lng: -1.6244 };
export const CENTRES: Centre[] = [
  { name: "National Centre for Radiotherapy, Oncology and Nuclear Medicine, Korle Bu Teaching Hospital", town: "Accra", region: "Greater Accra", kind: "Public", services: ["Radiotherapy", "Chemotherapy", "Nuclear medicine", "Oncology clinics"], ...ACCRA, website: "https://kbth.gov.gh", cancerCare: true },
  { name: "Komfo Anokye Teaching Hospital, oncology directorate", town: "Kumasi", region: "Ashanti", kind: "Public", services: ["Radiotherapy", "Chemotherapy", "Oncology clinics"], ...KUMASI, website: "https://kathhsp.org", cancerCare: true },
  { name: "Sweden Ghana Medical Centre", town: "Accra", region: "Greater Accra", kind: "Private", services: ["Radiotherapy", "Chemotherapy", "Pain control", "Psychosocial support"], lat: 5.6145, lng: -0.1595, website: "https://www.sgmccancercentre.com", cancerCare: true },
  { name: "Cape Coast Teaching Hospital", town: "Cape Coast", region: "Central", kind: "Public", services: ["Referral hospital", "Ask about cancer services"], lat: 5.1053, lng: -1.2466, cancerCare: false },
  { name: "Tamale Teaching Hospital", town: "Tamale", region: "Northern", kind: "Public", services: ["Referral hospital", "Ask about cancer services"], lat: 9.4075, lng: -0.8533, cancerCare: false },
  { name: "Ho Teaching Hospital", town: "Ho", region: "Volta", kind: "Public", services: ["Referral hospital", "Ask about cancer services"], lat: 6.6008, lng: 0.4713, cancerCare: false },
];
