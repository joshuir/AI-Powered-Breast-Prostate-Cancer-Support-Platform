import type { Block } from "@/db/schema";
export type TopicSeed = { slug: string; title: string; group: "Understand" | "Find out" | "Treat and recover"; summary: string; body: Block[] };

const spine: Block = { h: "Back pain with weak or numb legs", p: "If you have or have had cancer, get medical help immediately for new or severe back pain with weakness, numbness, trouble walking, or loss of bladder or bowel control. The spinal cord may be under pressure, and quick treatment can prevent lasting damage.", urgent: true, cite: ["christie-mscc"] };

export const BREAST: TopicSeed[] = [
  { slug: "overview", title: "Breast cancer overview", group: "Understand", summary: "What breast cancer is, how common it is and why finding it early matters.", body: [
    { p: "Breast cancer starts when cells in the breast grow out of control. Most cases are in women, but men can have it too: they make up about 0.5 to 1% of cases.", cite: ["who-breast"] },
    { h: "How common it is", p: "About 2.4 million women were diagnosed in 2024. In the least developed countries a woman is less likely to be diagnosed than in the richest ones, but more likely to die of it.", cite: ["who-breast"] },
    { h: "Why early matters", p: "In the WHO African Region, late diagnosis is linked to low awareness of early symptoms, delays in getting tests and weak referral systems. Acting on a change early is something you can control.", cite: ["afro-breast"] },
  ] },
  { slug: "symptoms", title: "Breast cancer symptoms and warning signs", group: "Understand", summary: "Changes to look for in the breast, nipple and underarm, and when to be seen.", body: [
    { p: "A symptom is something you notice. It is a reason to be checked, not proof of cancer. Many breast changes have other causes." },
    { h: "Changes to have checked", list: ["A lump or thickening in the breast, often without pain", "A change in size, shape or appearance", "Dimpling, redness, pitting or other skin changes", "A change in the nipple or the darker skin around it", "Discharge from the nipple, especially if there is blood"], cite: ["who-breast"] },
    { h: "Changes in men", list: ["A lump or thickening in or near the breast", "A nipple that turns inward or changes direction", "Swollen glands under the arm or near the collarbone"], cite: ["nci-b-male"] },
    { h: "When to be seen", p: "See a health worker about any lump that is not normal for you, even if it does not hurt. A breast wound that does not heal also needs checking.", cite: ["who-breast"] },
    spine,
  ] },
  { slug: "risk-factors", title: "Breast cancer risk factors and causes", group: "Understand", summary: "What raises the chance of breast cancer, and why a risk factor is not a diagnosis.", body: [
    { p: "A risk factor makes something more likely. It does not mean you have cancer, and having none does not rule it out." },
    { h: "Known risk factors", list: ["Getting older", "Breast cancer in your family", "Obesity", "Harmful use of alcohol", "Tobacco use", "Past radiation exposure", "Your history of periods and pregnancies", "Hormone therapy after menopause"], cite: ["who-breast"] },
    { h: "Inherited genes", p: "Changes in the BRCA1, BRCA2 and PALB2 genes can be passed down in families and raise the risk strongly. If several relatives have had breast cancer, ask about genetic counselling.", cite: ["who-breast", "nci-b-diagnosis"] },
    { h: "Most cases have no clear cause", p: "About 8 in 10 cases are in women with no risk factor that could have been changed, apart from being a woman and over 40. Cancer is not a punishment or anyone’s fault.", cite: ["who-breast"] },
  ] },
  { slug: "prevention", title: "Lowering your breast cancer risk", group: "Understand", summary: "Steps that can lower risk, and what they cannot promise.", body: [
    { h: "What you can change", list: ["Keep a healthy weight", "Avoid harmful drinking", "Do not smoke or use tobacco", "Talk through the risks before starting hormone therapy after menopause"], cite: ["who-breast"] },
    { h: "What this cannot do", p: "These steps lower risk. They do not remove it, so stay alert to changes and have them checked.", cite: ["who-breast"] },
    { h: "If cancer runs in your family", p: "Your care team can discuss genetic testing and whether you need checks earlier than others.", cite: ["nci-b-diagnosis"] },
  ] },
  { slug: "screening", title: "Breast screening and early detection", group: "Find out", summary: "The difference between screening and testing a symptom, and who screening is for.", body: [
    { h: "Screening is for people without symptoms", p: "A screening mammogram looks for changes before you can feel them. It is typically offered to women aged 50 to 69. What is available depends on where you live.", cite: ["who-breast"] },
    { h: "If you have a symptom, do not wait for screening", p: "You need an assessment now, whatever your age. In a primary care clinic this usually starts with a health worker examining your breasts and deciding whether to refer you.", cite: ["afro-breast"] },
  ] },
  { slug: "diagnosis", title: "How breast cancer is diagnosed", group: "Find out", summary: "The tests a clinician may use, and why only a biopsy confirms cancer.", body: [
    { h: "Tests you may have", list: ["Questions about your health, and a breast examination", "A diagnostic mammogram (a breast X-ray)", "A breast ultrasound", "A breast MRI", "A biopsy", "Genetic counselling and testing, for some people"], cite: ["nci-b-diagnosis"] },
    { h: "What a biopsy involves", p: "A small sample is taken, usually with a needle and sometimes with surgery. Ultrasound, a mammogram or MRI may guide the needle. A pathologist then looks at the cells.", cite: ["nci-b-diagnosis"] },
    { h: "What the pathology report says", list: ["Where in the breast the cancer started", "Its grade", "Whether it has grown into nearby tissue", "Results for hormone receptors and HER2"], cite: ["nci-b-diagnosis"] },
    { p: "A scan can show something that needs a closer look. A scan alone, or an AI summary of one, does not confirm cancer." },
  ] },
  { slug: "types", title: "Types of breast cancer", group: "Find out", summary: "Ductal carcinoma in situ, triple-negative, inflammatory and other types in plain words.", body: [
    { h: "Ductal carcinoma in situ (DCIS)", p: "Abnormal cells are in the milk ducts and have not spread into nearby tissue. It usually causes no symptoms and is mostly found on a mammogram.", cite: ["nci-b-dcis"] },
    { h: "Invasive breast cancer", p: "The cancer has grown into nearby normal breast tissue.", cite: ["nci-b-diagnosis"] },
    { h: "Triple-negative breast cancer", p: "The cells have no oestrogen or progesterone receptors and make little or no HER2. This affects which treatments can work.", cite: ["nci-b-tnbc"] },
    { h: "Paget disease of the breast", p: "A rare type that affects the nipple and often the darker skin around it. It can look like eczema, with itching, redness or flaking.", cite: ["nci-b-paget"] },
    { h: "Inflammatory breast cancer", p: "A type with its own treatment plan, which may include chemotherapy, surgery and radiation.", cite: ["nci-b-treatment"] },
  ] },
  { slug: "staging", title: "Breast cancer stages and grades", group: "Find out", summary: "What stages 0 to IV and grades 1 to 3 mean, and who decides them.", body: [
    { p: "Your care team works out the stage from the tumour’s size, the lymph nodes and any spread (called TNM), with its grade and biomarkers.", cite: ["nci-b-stages"] },
    { h: "Stages", list: ["Stage 0: abnormal cells with no sign of spread", "Stage I: small, in the breast or possibly in nearby lymph nodes", "Stage II: in the breast, nearby lymph nodes, or both", "Stage III: in lymph nodes near the breast, the breast skin or the chest wall", "Stage IV: spread to other parts of the body, such as bone, liver or lung"], cite: ["nci-b-stages"] },
    { h: "Grades", p: "Grade describes how the cells look under a microscope. Grade 1 is low, grade 2 is intermediate and grade 3 is high. Grade is not the same as stage.", cite: ["nci-b-stages"] },
  ] },
  { slug: "biomarkers", title: "Biomarker testing for breast cancer", group: "Find out", summary: "What ER, PR and HER2 results mean for treatment.", body: [
    { p: "Every breast cancer should be tested for hormone receptors and HER2. The results help decide the stage and the treatment.", cite: ["nci-b-diagnosis"] },
    { h: "Hormone receptors (ER and PR)", p: "If the result is positive, the cancer uses oestrogen or progesterone to grow, so hormone therapy may help.", cite: ["nci-b-stages", "who-breast"] },
    { h: "HER2", p: "HER2-positive cancers have more HER2 than normal and tend to grow faster. Medicines such as trastuzumab target it.", cite: ["nci-b-stages", "who-breast"] },
    { h: "Questions to ask", list: ["What are my ER, PR and HER2 results?", "How do they change my options?", "May I have a copy of the report?"] },
  ] },
  { slug: "treatment", title: "Breast cancer treatment options", group: "Treat and recover", summary: "Surgery, radiation and medicines, and how a team combines them.", body: [
    { p: "Treatment depends on the type, stage and biomarkers, on your general health and on what matters to you. Many people have more than one treatment.", cite: ["nci-b-treatment"] },
    { h: "Treating the breast area", list: ["Surgery to remove the cancer (lumpectomy) or the whole breast (mastectomy)", "Radiation therapy"], cite: ["who-breast"] },
    { h: "Treating the whole body", list: ["Hormone therapy", "Chemotherapy", "Targeted therapy", "Immunotherapy"], cite: ["nci-b-treatment"] },
    { p: "Do not stop or change a treatment without speaking to your care team first." },
  ] },
  { slug: "recovery", title: "Recovery and follow-up after breast cancer", group: "Treat and recover", summary: "What support and follow-up can include after treatment.", body: [
    { h: "Support that can help", list: ["Rehabilitation, to recover movement and strength", "Help finding your way through appointments and services", "Palliative care, which treats pain and symptoms at any stage"], cite: ["who-breast"] },
    { h: "Signs to report", p: "Tell your care team about new bone pain, shortness of breath, constant tiredness, yellow skin, headaches, or changes in speech or vision. There may be another cause, but they should be checked.", cite: ["nci-b-metastatic"] },
    spine,
  ] },
  { slug: "emotional-support", title: "Emotional support during breast cancer", group: "Treat and recover", summary: "Common feelings, when to ask for help and what can make a difference.", body: [
    { p: "Fear, sadness and anger are common. Distress can range from normal worry to feelings that affect daily life.", cite: ["nci-distress"] },
    { h: "What can help", list: ["Talking with someone you trust", "Counselling or talking therapy", "Learning ways to relax and lower stress", "Physical activity, if your care team agrees"], cite: ["nci-depression", "nci-distress"] },
    { h: "Ask for help now", p: "If you feel hopeless or have thoughts of ending your life, tell someone near you and a doctor today, or go to the nearest hospital. You do not have to handle this alone.", urgent: true, cite: ["nci-depression"] },
  ] },
];

const retention: Block = { h: "If you suddenly cannot pass urine", p: "Go to a hospital emergency department straight away. You may need a small tube, called a catheter, to drain the bladder.", urgent: true, cite: ["uhs-retention"] };

export const PROSTATE: TopicSeed[] = [
  { slug: "overview", title: "Prostate cancer overview", group: "Understand", summary: "What the prostate is, how prostate cancer behaves and who it affects.", body: [
    { p: "The prostate is a gland below the bladder that helps make semen. Prostate cancer starts when cells in it grow out of control. It is most common in older men.", cite: ["nci-p-treatment"] },
    { h: "How it behaves", p: "Most prostate cancers grow slowly. Some grow and spread quickly. Telling the two apart is a large part of diagnosis.", cite: ["acs-p-facts"] },
    { h: "Who is affected more", p: "Black men, including Caribbean men of African ancestry, are more likely to have prostate cancer than other men.", cite: ["acs-p-facts"] },
  ] },
  { slug: "symptoms", title: "Prostate cancer symptoms and warning signs", group: "Understand", summary: "Urinary changes and later signs, and why they often have another cause.", body: [
    { p: "Early prostate cancer often causes no symptoms. When symptoms appear, they are often from an enlarged prostate, which is not cancer. Only an assessment can tell.", cite: ["acs-p-black", "nci-p-treatment"] },
    { h: "Changes to have checked", list: ["Trouble starting to pass urine", "A weak or stop-and-go flow", "Passing urine often, especially at night", "Feeling that your bladder has not emptied", "Blood in your urine or semen"], cite: ["nci-p-treatment"] },
    { h: "Later signs", list: ["Pain in the back, hips or pelvis that does not go away", "Shortness of breath, tiredness, dizziness or pale skin"], cite: ["nci-p-treatment"] },
    retention, spine,
  ] },
  { slug: "risk-factors", title: "Prostate cancer risk factors", group: "Understand", summary: "Age, ancestry and family history, and what they do and do not tell you.", body: [
    { p: "A risk factor makes something more likely. It is not a diagnosis." },
    { h: "Known risk factors", list: ["Age: risk is higher after 50", "Ancestry: Black men are more likely to have it", "Family: having a father or brother with prostate cancer", "Genes: some inherited changes, including BRCA2"], cite: ["acs-p-facts", "acs-p-black"] },
    { h: "Weight and smoking", p: "Smoking and excess body weight may raise the risk of aggressive or fatal prostate cancer.", cite: ["acs-p-black"] },
  ] },
  { slug: "family-history", title: "Family history and genes in prostate cancer", group: "Understand", summary: "Which relatives matter, and when to ask about genetic testing.", body: [
    { h: "Close relatives", p: "Risk is higher if your father or brother has had prostate cancer. It rises further with more than one close relative, especially if they were young when it was found.", cite: ["acs-p-facts"] },
    { h: "Inherited gene changes", p: "BRCA1, BRCA2 and Lynch syndrome are linked to higher risk. Breast and ovarian cancer in the family can be a clue, so mention them too.", cite: ["acs-p-black"] },
    { h: "Before your appointment", list: ["Ask which relatives had cancer, and which type", "Ask how old they were when it was found", "Write it down and bring it with you"] },
  ] },
  { slug: "psa-test", title: "The PSA test and its limits", group: "Find out", summary: "What a PSA result can and cannot tell you.", body: [
    { p: "PSA is a protein made by the prostate. A blood test measures how much is in your blood. A raised level is not a diagnosis of cancer.", cite: ["nci-p-psa"] },
    { h: "Other reasons for a raised PSA", list: ["An enlarged prostate", "An infection or inflamed prostate", "A recent biopsy", "Hard exercise such as cycling, or ejaculation, in the two days before"], cite: ["nci-p-psa"] },
    { h: "There is no single normal level", p: "Above 4.0 ng/mL is generally treated as abnormal, but the right cut-off depends on age and medicines. Finasteride and dutasteride lower PSA, so say if you take them.", cite: ["nci-p-psa"] },
    { h: "The limits", p: "Only about 1 in 4 men who have a biopsy for a raised PSA turn out to have cancer. The test can also find slow cancers that would never have caused harm, leading to treatment with side effects.", cite: ["nci-p-psa", "iarc-p-overdiagnosis"] },
    { h: "Should you have one?", p: "Routine testing for every man is not generally recommended. Some groups suggest men at higher risk, including Black men, discuss it from age 40 or 45. Talk through the benefits and harms with a doctor.", cite: ["nci-p-psa"] },
  ] },
  { slug: "examination", title: "Clinical examination for prostate cancer", group: "Find out", summary: "What happens at a first appointment and during a rectal examination.", body: [
    { h: "What to expect", p: "The clinician asks about your symptoms, medicines and family history. They may do a digital rectal examination, feeling the prostate with a gloved finger for lumps or hard areas.", cite: ["nci-p-treatment"] },
    { h: "You are in control", p: "You can ask questions, ask for a chaperone, or stop at any time." },
    { h: "What it cannot tell you", p: "An examination can suggest more tests are needed. It cannot confirm or rule out cancer on its own." },
  ] },
  { slug: "imaging", title: "MRI and other prostate scans", group: "Find out", summary: "What MRI, ultrasound and PET scans are used for.", body: [
    { h: "Scans you may have", list: ["MRI, to look closely at the prostate and guide a biopsy", "Ultrasound, often used during a biopsy", "PSMA PET, to look for prostate cancer cells in the body"], cite: ["nci-p-treatment", "nci-p-psa"] },
    { h: "What a scan means", p: "A scan can show an area that looks suspicious. A biopsy is needed to confirm whether it is cancer." },
  ] },
  { slug: "biopsy", title: "Prostate biopsy and pathology", group: "Find out", summary: "How samples are taken, the risks, and what the report covers.", body: [
    { h: "How it is done", p: "A thin needle takes small samples, through the rectum or the skin behind the scrotum. Ultrasound guides it, and MRI results may show where to look.", cite: ["nci-p-psa"] },
    { h: "Risks", p: "A biopsy can cause pain, bleeding or infection. Ask what to watch for and who to contact afterwards.", cite: ["nci-p-psa"] },
    { h: "The report", p: "A pathologist checks the samples for cancer cells. If there are any, the report gives a Gleason score and Grade Group.", cite: ["nci-p-treatment"] },
  ] },
  { slug: "gleason", title: "Gleason scores and Grade Groups", group: "Find out", summary: "How to read the grade on a prostate pathology report.", body: [
    { p: "The Gleason score adds the grades of the two most common patterns of cells in the samples. Grade Groups put the same information on a simpler scale of 1 to 5.", cite: ["nci-p-treatment"] },
    { h: "Grade Groups", list: ["Grade Group 1: Gleason 6 or lower", "Grade Groups 2 and 3: Gleason 7", "Grade Group 4: Gleason 8", "Grade Group 5: Gleason 9 or 10"], cite: ["nci-p-treatment"] },
    { h: "What it means", p: "A higher group means the cancer is more likely to grow and spread quickly. It is one part of the picture, with PSA and stage.", cite: ["nci-p-treatment"] },
  ] },
  { slug: "staging", title: "Prostate cancer stages", group: "Find out", summary: "What stages I to IV mean, and how PSA and grade affect them.", body: [
    { p: "Your care team uses PSA, Grade Group, examination and scans to work out the stage.", cite: ["nci-p-treatment"] },
    { h: "Stages", list: ["Stage I: only in the prostate, with a low PSA and Grade Group 1", "Stage II: only in the prostate, but more advanced", "Stage III: a high PSA, a high grade, or spread to nearby tissue", "Stage IV: spread to nearby lymph nodes or distant parts of the body, often bone"], cite: ["nci-p-treatment"] },
  ] },
  { slug: "treatment", title: "Prostate cancer treatment options", group: "Treat and recover", summary: "From careful monitoring to surgery, radiation and medicines.", body: [
    { h: "Monitoring first", p: "Some cancers are watched with regular tests and treated only if they change. This is called active surveillance and can avoid side effects.", cite: ["nci-p-treatment"] },
    { h: "Active treatments", list: ["Surgery to remove the prostate", "Radiation, from outside the body or from seeds placed inside", "Hormone therapy, which lowers or blocks male hormones", "Chemotherapy", "Targeted therapy and immunotherapy, for some men"], cite: ["nci-p-treatment"] },
    { h: "Side effects to discuss", p: "Surgery and radiation can cause erection problems and urine leakage or other urinary problems. Hormone therapy can cause hot flushes, sexual problems and weaker bones.", cite: ["nci-p-treatment"] },
    { p: "Do not stop or change a treatment without speaking to your care team first." },
  ] },
  { slug: "recovery", title: "Recovery and follow-up after prostate cancer", group: "Treat and recover", summary: "Follow-up tests and getting help with side effects.", body: [
    { h: "Follow-up", p: "Some tests are repeated during treatment to see how well it is working. Others continue afterwards, to check whether the cancer has come back.", cite: ["nci-p-treatment"] },
    { h: "Side effects are worth raising", p: "Leakage, erection problems and hot flushes are common topics for your care team. Tell them, even if it feels awkward.", cite: ["nci-p-treatment"] },
    spine,
  ] },
  { slug: "mens-health", title: "Men’s health and emotional support", group: "Treat and recover", summary: "Talking about worry, relationships and asking for help.", body: [
    { p: "Many men find it hard to talk about cancer, sex or bladder problems. Distress is common and is a normal thing to bring to an appointment.", cite: ["nci-distress"] },
    { h: "What can help", list: ["Talking with someone you trust, or bringing them to appointments", "Counselling or talking therapy", "Physical activity, if your care team agrees"], cite: ["nci-depression"] },
    { h: "Ask for help now", p: "If you feel hopeless or have thoughts of ending your life, tell someone near you and a doctor today, or go to the nearest hospital. You do not have to handle this alone.", urgent: true, cite: ["nci-depression"] },
  ] },
];

export const GLOSSARY: { term: string; meaning: string; specialty?: "breast-cancer" | "prostate-cancer"; source?: string }[] = [
  { term: "Active surveillance", meaning: "Watching a slow cancer with regular tests, and treating it only if it changes.", specialty: "prostate-cancer", source: "nci-p-treatment" },
  { term: "Benign", meaning: "Not cancer." },
  { term: "Benign prostatic hyperplasia (BPH)", meaning: "An enlarged prostate that is not cancer. It can cause the same urinary symptoms.", specialty: "prostate-cancer", source: "nci-p-treatment" },
  { term: "Biomarker", meaning: "Something measured in cells or blood that tells the team about a cancer, such as HER2." , source: "nci-b-stages" },
  { term: "Biopsy", meaning: "Taking a small sample of tissue so a pathologist can look at the cells.", source: "nci-b-diagnosis" },
  { term: "BRCA1 and BRCA2", meaning: "Genes that everyone has. Inherited changes in them raise the risk of some cancers, including breast and prostate.", source: "who-breast" },
  { term: "Digital rectal examination (DRE)", meaning: "A clinician feels the prostate with a gloved finger.", specialty: "prostate-cancer", source: "nci-p-treatment" },
  { term: "Ductal carcinoma in situ (DCIS)", meaning: "Abnormal cells in the milk ducts that have not spread.", specialty: "breast-cancer", source: "nci-b-dcis" },
  { term: "Gleason score", meaning: "A grade for prostate cancer based on how the cells look under a microscope.", specialty: "prostate-cancer", source: "nci-p-treatment" },
  { term: "Grade", meaning: "How abnormal the cancer cells look. It is not the same as stage.", source: "nci-b-stages" },
  { term: "HER2", meaning: "A protein that helps cells grow. Some breast cancers have too much of it.", specialty: "breast-cancer", source: "nci-b-stages" },
  { term: "Lumpectomy", meaning: "Surgery to remove the cancer and some tissue around it, keeping the breast.", specialty: "breast-cancer", source: "who-breast" },
  { term: "Mammogram", meaning: "An X-ray of the breast.", specialty: "breast-cancer", source: "nci-b-diagnosis" },
  { term: "Mastectomy", meaning: "Surgery to remove the whole breast.", specialty: "breast-cancer", source: "who-breast" },
  { term: "Metastasis", meaning: "Cancer that has spread from where it started to another part of the body.", source: "nci-b-stages" },
  { term: "Overdiagnosis", meaning: "Finding a cancer that would never have caused symptoms or harm.", source: "iarc-p-overdiagnosis" },
  { term: "Pathologist", meaning: "A doctor who examines cells and tissue to find disease.", source: "nci-p-treatment" },
  { term: "PSA (prostate-specific antigen)", meaning: "A protein made by the prostate and measured with a blood test.", specialty: "prostate-cancer", source: "nci-p-psa" },
  { term: "Stage", meaning: "How large a cancer is and how far it has spread.", source: "nci-b-stages" },
  { term: "TNM", meaning: "A staging system: tumour size, lymph nodes and metastasis.", source: "nci-b-stages" },
];
export const FAQS = [
  { question: "Can the AI tell me if I have cancer?", answer: "No. The AI organises what you tell it and suggests what to ask next. Only a qualified doctor can diagnose cancer, usually after scans and a biopsy." },
  { question: "Can I use the symptom check now?", answer: "Yes, as a test version. It tells you how soon to see a health worker and what may need checking, using fixed safety rules and sourced pages. Its rules are still waiting for clinical approval, and only tests and a qualified clinician can diagnose cancer." },
  { question: "Who can see my information?", answer: "You, and the clinicians assigned to your care. Administrators run the platform but cannot open medical records. Every time staff open a record, it is logged." },
  { question: "What should I do in an emergency?", answer: "Do not wait for an online reply. Call 112 in Ghana, or go to the nearest hospital emergency department." },
  { question: "Does a raised PSA mean I have prostate cancer?", answer: "No. An enlarged prostate, an infection or recent exercise can also raise PSA. A doctor will decide whether you need more tests." },
  { question: "My breast lump does not hurt. Should I still have it checked?", answer: "Yes. Lumps from breast cancer are often painless. See a health worker about any lump that is not normal for you." },
];
export const SPECIALTIES = [
  { slug: "breast-cancer", name: "Breast cancer", centreName: "Breast Cancer Centre", theme: "blue", intro: "Clear information on breast changes, tests and treatment, for women and men.", topics: BREAST,
    items: { symptom: ["Lump or thickening", "Change in size or shape", "Nipple discharge", "Nipple change", "Skin dimpling or redness", "Underarm swelling", "Persistent discomfort"], risk_factor: ["Age", "Family history", "BRCA1, BRCA2 or PALB2 change", "Previous breast condition", "Obesity", "Alcohol", "Tobacco", "Radiation exposure", "Hormone therapy"], document_type: ["Mammogram", "Breast ultrasound", "Breast MRI", "Biopsy or pathology report", "Blood test"], practitioner_type: ["Breast surgeon", "Breast specialist", "Medical oncologist", "Clinical oncologist", "Radiologist", "Histopathologist", "Oncology nurse"] } },
  { slug: "prostate-cancer", name: "Prostate cancer", centreName: "Prostate Cancer Centre", theme: "black", intro: "Clear information on urinary changes, PSA tests and treatment, for men and families.", topics: PROSTATE,
    items: { symptom: ["Difficulty passing urine", "Weak or interrupted flow", "Frequent urination", "Night-time urination", "Blood in urine or semen", "Pelvic or lower-back pain", "Bone pain"], risk_factor: ["Age", "Family history", "Black African or Caribbean ancestry", "BRCA2 or other gene change", "Previous PSA results"], document_type: ["Prostate MRI", "Ultrasound report", "PSA result", "Biopsy or pathology report"], practitioner_type: ["Urologist", "Urological oncologist", "Medical oncologist", "Clinical oncologist", "Radiologist", "Histopathologist", "Oncology nurse"] } },
];
export const PAGES = [
  { url: "/research", title: "Cancer research: reports, comparisons and statistics", summary: "Evidence reports from peer-reviewed studies, cancer statistics for Ghana, Africa and the world, and cancers compared side by side.", body: "research evidence studies trials journals systematic review meta-analysis references compare statistics incidence deaths mortality burden Ghana Africa GLOBOCAN" },
  { url: "/assistant", title: "Ask about cancer", summary: "A chat that answers cancer questions with its sources.", body: "assistant chat chatbot question answer explain words letter report" },
  { url: "/how-it-works", title: "How AI assessment works", summary: "What the AI does, what doctors do and who decides.", body: "artificial intelligence symptom check report doctor review escalation assessment" },
  { url: "/professionals", title: "For medical professionals", summary: "Specialist types, registration checks and how patients are assigned.", body: "doctors specialists oncologist urologist radiologist surgeon nurse register verify" },
  { url: "/resources", title: "Health education and resources", summary: "All topics, medical words and the sources behind them.", body: "articles glossary library sources references education" },
  { url: "/safety", title: "Clinical safety and AI limitations", summary: "What the platform must never do, and what to do in an emergency.", body: "emergency diagnosis limits ambulance 112 risk" },
  { url: "/about", title: "About the platform", summary: "Why it exists and what is ready today.", body: "mission ghana africa who we are" },
  { url: "/privacy", title: "Privacy and data protection", summary: "What we collect, who can see it and your rights.", body: "data protection act 843 cookies analytics consent delete correct records" },
  { url: "/contact", title: "Contact and support", summary: "Send the support team a message.", body: "help email support phone" },
  { url: "/terms", title: "Terms of service", summary: "The rules for using the platform.", body: "legal agreement account" },
];
