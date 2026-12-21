import type { AppLanguage, GuideResponse } from "@medilo/shared";
import { AI_DISCLAIMER, AI_DISCLAIMER_HI } from "@medilo/shared";

interface Topic {
  slug: string;
  name: string;
  nameHi: string;
  keywords: string[];
  reason: string;
  reasonHi: string;
}

const TOPICS: Topic[] = [
  {
    slug: "cardiology",
    name: "Cardiology",
    nameHi: "हृदय रोग (कार्डियोलॉजी)",
    keywords: ["heart", "chest pain", "blood pressure", "bp", "palpitation", "cholesterol", "seene", "dil", "chhati", "सीने", "दिल", "छाती", "दर्द"],
    reason: "Heart and blood-pressure concerns are usually assessed by a cardiologist or general physician.",
    reasonHi: "दिल और रक्तचाप (बीपी) से जुड़ी समस्याओं की जांच आमतौर पर हृदय रोग विशेषज्ञ या सामान्य चिकित्सक करते हैं।",
  },
  {
    slug: "ophthalmology",
    name: "Ophthalmology",
    nameHi: "नेत्र रोग",
    keywords: ["eye", "eyes", "vision", "cataract", "aankh", "chashma", "blurred", "आँख", "आंख", "मोतियाबिंद"],
    reason: "Eye and vision concerns are assessed by an ophthalmologist.",
    reasonHi: "आंखों और दृष्टि से जुड़ी समस्याओं की जांच नेत्र रोग विशेषज्ञ करते हैं।",
  },
  {
    slug: "orthopaedics",
    name: "Orthopaedics",
    nameHi: "हड्डी रोग (ऑर्थोपेडिक्स)",
    keywords: ["knee", "joint", "bone", "fracture", "back pain", "ghutna", "haddi", "kamar", "shoulder", "घुटना", "हड्डी", "जोड़", "कमर"],
    reason: "Bone, joint and injury concerns are assessed by an orthopaedic specialist.",
    reasonHi: "हड्डियों, जोड़ों और चोट से जुड़ी समस्याओं की जांच हड्डी रोग विशेषज्ञ करते हैं।",
  },
  {
    slug: "obstetrics-gynaecology",
    name: "Obstetrics & Gynaecology",
    nameHi: "प्रसूति एवं स्त्री रोग",
    keywords: ["pregnancy", "pregnant", "delivery", "garbh", "period", "gynae", "caesarean", "ultrasound", "गर्भ", "प्रसव", "डिलीवरी"],
    reason: "Pregnancy and reproductive health concerns are assessed by an obstetrician or gynaecologist.",
    reasonHi: "गर्भावस्था और महिला स्वास्थ्य से जुड़ी समस्याओं की जांच प्रसूति एवं स्त्री रोग विशेषज्ञ करते हैं।",
  },
  {
    slug: "paediatrics",
    name: "Paediatrics",
    nameHi: "बाल रोग",
    keywords: ["child", "baby", "infant", "bacche", "baccha", "vaccination", "newborn", "बच्चा", "बच्चे", "शिशु"],
    reason: "Health concerns for children are assessed by a paediatrician.",
    reasonHi: "बच्चों से जुड़ी स्वास्थ्य समस्याओं की जांच बाल रोग विशेषज्ञ करते हैं।",
  },
  {
    slug: "ent",
    name: "ENT",
    nameHi: "कान, नाक और गला (ENT)",
    keywords: ["ear", "nose", "throat", "sinus", "kaan", "naak", "gala", "hearing", "कान", "नाक", "गला"],
    reason: "Ear, nose and throat concerns are assessed by an ENT specialist.",
    reasonHi: "कान, नाक और गले से जुड़ी समस्याओं की जांच ENT विशेषज्ञ करते हैं।",
  },
  {
    slug: "nephrology",
    name: "Nephrology",
    nameHi: "गुर्दा रोग (नेफ्रोलॉजी)",
    keywords: ["kidney", "dialysis", "gurda", "urine", "creatinine", "गुर्दा", "किडनी", "डायलिसिस"],
    reason: "Kidney concerns and dialysis planning are managed by a nephrologist.",
    reasonHi: "गुर्दे (किडनी) और डायलिसिस से जुड़ी समस्याओं की देखरेख नेफ्रोलॉजिस्ट करते हैं।",
  },
  {
    slug: "dermatology",
    name: "Dermatology",
    nameHi: "त्वचा रोग",
    keywords: ["skin", "rash", "acne", "twacha", "khujli", "hair fall", "त्वचा", "खुजली", "दाने"],
    reason: "Skin, hair and nail concerns are assessed by a dermatologist.",
    reasonHi: "त्वचा, बाल और नाखून से जुड़ी समस्याओं की जांच त्वचा रोग विशेषज्ञ करते हैं।",
  },
  {
    slug: "general-medicine",
    name: "General Medicine",
    nameHi: "सामान्य चिकित्सा",
    keywords: ["fever", "cough", "weakness", "checkup", "bukhar", "khansi", "thakan", "cold", "बुखार", "खांसी", "कमजोरी"],
    reason: "Common symptoms are usually a good fit for a general physician, who can refer you onward.",
    reasonHi: "सामान्य लक्षणों के लिए पहले सामान्य चिकित्सक (फ़िज़िशियन) से मिलना उचित रहता है, जो जरूरत पड़ने पर विशेषज्ञ को रेफर कर सकते हैं।",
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
export function buildNavigationGuide(query: string, language: AppLanguage = "en"): GuideResponse {
  const hi = language === "hi";
  const normalized = query.toLowerCase();
  const matched: GuideResponse["matched"] = [];

  for (const topic of TOPICS) {
    const hit = topic.keywords.find((keyword) => normalized.includes(keyword));
    if (hit && !matched.some((item) => item.slug === topic.slug)) {
      matched.push({
        slug: topic.slug,
        name: hi ? topic.nameHi : topic.name,
        reason: hi
          ? `${topic.reasonHi} आपने "${hit}" लिखा है।`
          : `${topic.reason} You mentioned "${hit}".`,
      });
    }
  }

  const emergencyNotice = detectEmergency(query);
  if (matched.length === 0) {
    matched.push({
      slug: "general-medicine",
      name: hi ? "सामान्य चिकित्सा" : "General Medicine",
      reason: hi
        ? "जब आप सुनिश्चित न हों कि किस विशेषज्ञ से मिलें, तो सामान्य चिकित्सक से शुरुआत करना सबसे सुरक्षित विकल्प है।"
        : "A general physician is a sensible first point of contact when you are unsure which specialist to see.",
    });
  }

  const steps = hi
    ? [
        `अपने शहर में ${matched[0]!.name} से जुड़े अस्पतालों और अनुमानित खर्च की तुलना करें।`,
        "उपलब्धता, समय और अंतिम शुल्क की पुष्टि के लिए अस्पताल को कॉल करें।",
        "अपनी वर्तमान दवाइयों, एलर्जी और पुरानी रिपोर्ट की सूची साथ रखें।",
        "पूछें कि पैकेज में क्या शामिल है और किस चीज का अलग शुल्क लगेगा।",
      ]
    : [
        `Compare ${matched[0]!.name} providers and indicative costs in your city.`,
        "Call the provider to confirm availability, appointment time and the final price.",
        "Take a list of your current medicines, allergies and previous reports.",
        "Ask what is included in the quoted package and what costs extra.",
      ];
  if (emergencyNotice) {
    steps.unshift(
      hi
        ? "तुरंत 108 पर कॉल करें या नजदीकी आपातकालीन विभाग जाएं। ऑनलाइन जवाब का इंतजार न करें।"
        : "Call 108 now or go to the nearest emergency department. Do not wait for an online answer.",
    );
  }

  return {
    matched: matched.slice(0, 3),
    steps,
    emergencyNotice,
    disclaimer: hi ? AI_DISCLAIMER_HI : AI_DISCLAIMER,
  };
}
