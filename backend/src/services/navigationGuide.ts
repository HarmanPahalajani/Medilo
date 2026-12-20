import type { GuideResponse } from "@swasthya/shared";
import { AI_DISCLAIMER } from "@swasthya/shared";

interface Topic {
  slug: string;
  name: string;
  keywords: string[];
  reason: string;
}

const TOPICS: Topic[] = [
  {
    slug: "cardiology",
    name: "Cardiology",
    keywords: ["heart", "chest pain", "blood pressure", "bp", "palpitation", "cholesterol", "seene", "dil", "chhati", "सीने", "दिल", "छाती", "दर्द"],
    reason: "Heart and blood-pressure concerns are usually assessed by a cardiologist or general physician.",
  },
  {
    slug: "ophthalmology",
    name: "Ophthalmology",
    keywords: ["eye", "eyes", "vision", "cataract", "aankh", "chashma", "blurred", "आँख", "आंख", "मोतियाबिंद"],
    reason: "Eye and vision concerns are assessed by an ophthalmologist.",
  },
  {
    slug: "orthopaedics",
    name: "Orthopaedics",
    keywords: ["knee", "joint", "bone", "fracture", "back pain", "ghutna", "haddi", "kamar", "shoulder", "घुटना", "हड्डी", "जोड़", "कमर"],
    reason: "Bone, joint and injury concerns are assessed by an orthopaedic specialist.",
  },
  {
    slug: "obstetrics-gynaecology",
    name: "Obstetrics & Gynaecology",
    keywords: ["pregnancy", "pregnant", "delivery", "garbh", "period", "gynae", "caesarean", "ultrasound", "गर्भ", "प्रसव", "डिलीवरी"],
    reason: "Pregnancy and reproductive health concerns are assessed by an obstetrician or gynaecologist.",
  },
  {
    slug: "paediatrics",
    name: "Paediatrics",
    keywords: ["child", "baby", "infant", "bacche", "baccha", "vaccination", "newborn", "बच्चा", "बच्चे", "शिशु"],
    reason: "Health concerns for children are assessed by a paediatrician.",
  },
  {
    slug: "ent",
    name: "ENT",
    keywords: ["ear", "nose", "throat", "sinus", "kaan", "naak", "gala", "hearing", "कान", "नाक", "गला"],
    reason: "Ear, nose and throat concerns are assessed by an ENT specialist.",
  },
  {
    slug: "nephrology",
    name: "Nephrology",
    keywords: ["kidney", "dialysis", "gurda", "urine", "creatinine", "गुर्दा", "किडनी", "डायलिसिस"],
    reason: "Kidney concerns and dialysis planning are managed by a nephrologist.",
  },
  {
    slug: "dermatology",
    name: "Dermatology",
    keywords: ["skin", "rash", "acne", "twacha", "khujli", "hair fall", "त्वचा", "खुजली", "दाने"],
    reason: "Skin, hair and nail concerns are assessed by a dermatologist.",
  },
  {
    slug: "general-medicine",
    name: "General Medicine",
    keywords: ["fever", "cough", "weakness", "checkup", "bukhar", "khansi", "thakan", "cold", "बुखार", "खांसी", "कमजोरी"],
    reason: "Common symptoms are usually a good fit for a general physician, who can refer you onward.",
  },
];

const EMERGENCY_KEYWORDS = [
  "chest pain",
  "heart attack",
  "breathless",
  "breathing difficulty",
  "saans",
  "stroke",
  "paralysis",
  "unconscious",
  "heavy bleeding",
  "severe bleeding",
  "seizure",
  "fits",
  "suicide",
  "self harm",
  "seene mein dard",
  "सीने में दर्द",
  "सांस लेने में",
  "साँस लेने में",
  "खून बह",
  "बेहोश",
];

export function detectEmergency(text: string): boolean {
  const normalized = text.toLowerCase();
  return EMERGENCY_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

/**
 * Rule-based, deterministic navigation help. It is intentionally labelled as
 * guidance, not diagnosis, and works without any AI credentials.
 */
export function buildNavigationGuide(query: string): GuideResponse {
  const normalized = query.toLowerCase();
  const matched: GuideResponse["matched"] = [];

  for (const topic of TOPICS) {
    const hit = topic.keywords.find((keyword) => normalized.includes(keyword));
    if (hit && !matched.some((item) => item.slug === topic.slug)) {
      matched.push({
        slug: topic.slug,
        name: topic.name,
        reason: `${topic.reason} You mentioned "${hit}".`,
      });
    }
  }

  const emergencyNotice = detectEmergency(query);
  if (matched.length === 0) {
    matched.push({
      slug: "general-medicine",
      name: "General Medicine",
      reason: "A general physician is a sensible first point of contact when you are unsure which specialist to see.",
    });
  }

  const steps = [
    `Compare ${matched[0]!.name} providers and indicative costs in your city.`,
    "Call the provider to confirm availability, appointment time and the final price.",
    "Take a list of your current medicines, allergies and previous reports.",
    "Ask what is included in the quoted package and what costs extra.",
  ];
  if (emergencyNotice) {
    steps.unshift("Call 108 now or go to the nearest emergency department. Do not wait for an online answer.");
  }

  return {
    matched: matched.slice(0, 3),
    steps,
    emergencyNotice,
    disclaimer: AI_DISCLAIMER,
  };
}
