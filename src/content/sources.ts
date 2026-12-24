export type SourceSeed = { key: string; organisation: string; title: string; url: string; published: string | null };
export const CHECKED_ON = "2026-12-24";
const NCI = "National Cancer Institute";
export const SOURCES: SourceSeed[] = [
  { key: "who-breast", organisation: "World Health Organization", title: "Breast cancer: fact sheet", url: "https://www.who.int/news-room/fact-sheets/detail/breast-cancer", published: "3 July 2026" },
  { key: "afro-breast", organisation: "WHO Regional Office for Africa", title: "Evaluation and workup for suspected breast cancer using a primary health care approach", url: "https://afro.who.int/publications/evaluation-and-workup-suspected-breast-cancer-using-primary-health-care-approach", published: "14 August 2026" },
  { key: "nci-b-diagnosis", organisation: NCI, title: "How breast cancer is diagnosed", url: "https://www.cancer.gov/types/breast/diagnosis", published: "2 December 2025" },
  { key: "nci-b-stages", organisation: NCI, title: "Breast cancer stages", url: "https://www.cancer.gov/types/breast/stages", published: "4 March 2026" },
  { key: "nci-b-treatment", organisation: NCI, title: "Breast cancer treatment", url: "https://www.cancer.gov/types/breast/patient/breast-treatment-pdq", published: "2 December 2025" },
  { key: "nci-b-dcis", organisation: NCI, title: "What is ductal carcinoma in situ?", url: "https://www.cancer.gov/types/breast/breast-cancer-types/dcis", published: null },
  { key: "nci-b-tnbc", organisation: NCI, title: "What is triple-negative breast cancer?", url: "https://www.cancer.gov/types/breast/breast-cancer-types/triple-negative", published: null },
  { key: "nci-b-paget", organisation: NCI, title: "Paget disease of the breast", url: "https://www.cancer.gov/types/breast/breast-cancer-types/paget-disease-breast", published: null },
  { key: "nci-b-male", organisation: NCI, title: "Breast cancer in men", url: "https://www.cancer.gov/types/breast/patient/male-breast-treatment-pdq", published: null },
  { key: "nci-b-metastatic", organisation: NCI, title: "Metastatic breast cancer", url: "https://www.cancer.gov/types/breast/stages/metastatic-breast-cancer", published: null },
  { key: "nci-p-treatment", organisation: NCI, title: "Prostate cancer treatment: patient version", url: "https://www.cancer.gov/types/prostate/patient/prostate-treatment-pdq", published: "28 October 2026" },
  { key: "nci-p-psa", organisation: NCI, title: "Prostate-specific antigen (PSA) test", url: "https://www.cancer.gov/types/prostate/psa-fact-sheet", published: "31 January 2025" },
  { key: "acs-p-facts", organisation: "American Cancer Society", title: "Prostate cancer fact sheet for patients and caregivers", url: "https://www.cancer.org/content/dam/cancer-org/cancer-control/en/booklets-flyers/prostate-cancer-fact-sheet-patient-version.pdf", published: null },
  { key: "acs-p-black", organisation: "American Cancer Society", title: "Cancer facts and figures for African American and Black people 2022 to 2024", url: "https://www.cancer.org/content/dam/cancer-org/research/cancer-facts-and-statistics/cancer-facts-and-figures-for-african-americans/2022-2024-cff-aa.pdf", published: "2022" },
  { key: "iarc-p-overdiagnosis", organisation: "International Agency for Research on Cancer", title: "Prostate cancer incidence in Europe and overdiagnosis: press release 354", url: "https://www.iarc.who.int/wp-content/uploads/2024/09/pr354_E.pdf", published: "4 September 2024" },
  { key: "nci-distress", organisation: NCI, title: "Adjustment to cancer: anxiety and distress", url: "https://www.cancer.gov/about-cancer/coping/feelings/anxiety-distress-pdq", published: null },
  { key: "nci-depression", organisation: NCI, title: "Depression: patient version", url: "https://www.cancer.gov/about-cancer/coping/feelings/depression-pdq", published: null },
  { key: "christie-mscc", organisation: "The Christie NHS Foundation Trust", title: "Spinal cord compression: what to look out for", url: "https://www.christie.nhs.uk/your-treatment-and-care/services/metastatic-spinal-cord-compression-mscc/information-for-mscc-patients/spinal-cord-compression-what-to-look-out-for", published: null },
  { key: "uhs-retention", organisation: "University Hospitals Sussex NHS Foundation Trust", title: "Lower urinary tract symptoms for men", url: "https://www.uhsussex.nhs.uk/resources/lower-urinary-tract-symptoms-luts-for-men/", published: null },
];
