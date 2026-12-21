import type { AppLanguage } from "@medilo/shared";

export const CITY_NAMES_HI: Record<string, string> = {
  Jaipur: "जयपुर",
  Lucknow: "लखनऊ",
  Indore: "इंदौर",
  Bhopal: "भोपाल",
  Patna: "पटना",
  Nagpur: "नागपुर",
  Surat: "सूरत",
  Coimbatore: "कोयंबटूर",
  Delhi: "दिल्ली",
  "New Delhi": "नई दिल्ली",
  Mumbai: "मुंबई",
  Bengaluru: "बेंगलुरु",
  Bangalore: "बेंगलुरु",
  Kolkata: "कोलकाता",
  Chennai: "चेन्नई",
  Hyderabad: "हैदराबाद",
  Pune: "पुणे",
  Ahmedabad: "अहमदाबाद",
  Ranchi: "रांची",
};

export const STATE_NAMES_HI: Record<string, string> = {
  Rajasthan: "राजस्थान",
  "Uttar Pradesh": "उत्तर प्रदेश",
  "Madhya Pradesh": "मध्य प्रदेश",
  Bihar: "बिहार",
  Maharashtra: "महाराष्ट्र",
  Gujarat: "गुजरात",
  "Tamil Nadu": "तमिलनाडु",
  Delhi: "दिल्ली",
  Karnataka: "कर्नाटक",
  "West Bengal": "पश्चिम बंगाल",
  Telangana: "तेलंगाना",
  Jharkhand: "झारखंड",
};

export const PROVIDER_TYPE_HI: Record<string, string> = {
  hospital: "अस्पताल",
  clinic: "क्लिनिक",
  diagnostic_center: "डायग्नोस्टिक केंद्र",
  doctor: "डॉक्टर",
};

export const SERVICE_CATEGORY_HI: Record<string, string> = {
  consultation: "परामर्श",
  diagnostic: "जांच",
  diagnostics: "जांच",
  procedure: "प्रक्रिया / इलाज",
  medicine: "दवाइयाँ",
  follow_up: "फ़ॉलो-अप",
  other: "अन्य",
};

export const ROOM_CATEGORY_HI: Record<string, string> = {
  general: "जनरल वार्ड",
  semi_private: "सेमी-प्राइवेट कमरा",
  private: "प्राइवेट कमरा",
  icu: "आईसीयू (ICU)",
};

export const PRICE_CONFIDENCE_HI: Record<string, string> = {
  high: "उच्च भरोसा",
  medium: "मध्यम भरोसा",
  low: "कम भरोसा",
};

export const SOURCE_TYPE_HI: Record<string, string> = {
  synthetic_demo: "सिंथेटिक डेमो डेटासेट",
  provider_submitted: "अस्पताल द्वारा दर्ज दर",
  public_reference: "सरकारी संदर्भ दरें",
};

export const CARE_PLAN_STATUS_HI: Record<string, string> = {
  active: "सक्रिय",
  completed: "पूर्ण",
  archived: "संग्रहित",
};

export const APPOINTMENT_STATUS_HI: Record<string, string> = {
  planned: "निर्धारित",
  completed: "पूर्ण",
  cancelled: "रद्द",
};

export const EXPENSE_STATUS_HI: Record<string, string> = {
  planned: "योजित",
  paid: "भुगतान किया",
};

export const SPECIALTY_NAMES_HI: Record<string, string> = {
  "General Medicine": "सामान्य चिकित्सा",
  Cardiology: "हृदय रोग (कार्डियोलॉजी)",
  Orthopaedics: "हड्डी रोग (ऑर्थोपेडिक्स)",
  Ophthalmology: "नेत्र रोग",
  "Obstetrics & Gynaecology": "प्रसूति एवं स्त्री रोग",
  Paediatrics: "बाल रोग",
  ENT: "कान, नाक और गला (ENT)",
  Nephrology: "गुर्दा रोग (नेफ्रोलॉजी)",
  Radiology: "रेडियोलॉजी (एक्स-रे / सीटी / एमआरआई)",
  Pathology: "पैथोलॉजी (लैब जांच)",
  Dermatology: "त्वचा रोग",
};

export const SPECIALTY_DESC_HI: Record<string, string> = {
  "Everyday illness, prevention and referrals.": "सामान्य बीमारी, रोकथाम और विशेषज्ञ रेफरल।",
  "Heart and blood-vessel conditions.": "दिल और रक्त वाहिकाओं से जुड़ी समस्याएं।",
  "Bones, joints, muscles and injuries.": "हड्डियों, जोड़ों, मांसपेशियों और चोटों का इलाज।",
  "Eye care and vision surgery.": "आंखों की जांच और दृष्टि संबंधी सर्जरी।",
  "Pregnancy and women's health.": "गर्भावस्था और महिलाओं का स्वास्थ्य।",
  "Health care for children and adolescents.": "बच्चों और किशोरों की स्वास्थ्य देखभाल।",
  "Ear, nose and throat care.": "कान, नाक और गले से जुड़ी देखभाल।",
  "Kidney care, including dialysis.": "गुर्दे की देखभाल और डायलिसिस।",
  "Imaging such as X-ray, CT and MRI.": "एक्स-रे, सीटी स्कैन और एमआरआई जैसी जांचें।",
  "Laboratory tests and reporting.": "लैब रक्त जांच और रिपोर्टिंग।",
  "Skin, hair and nail conditions.": "त्वचा, बाल और नाखून से जुड़ी समस्याएं।",
};

export const SERVICE_NAMES_HI: Record<string, string> = {
  "general-consultation": "सामान्य चिकित्सक परामर्श",
  "specialist-consultation": "विशेषज्ञ डॉक्टर परामर्श",
  cbc: "कम्प्लीट ब्लड काउंट (CBC)",
  "chest-xray": "चेस्ट एक्स-रे",
  "mri-brain": "मस्तिष्क एमआरआई (MRI Brain)",
  "ct-abdomen": "पेट सीटी स्कैन (CT Abdomen)",
  ecg: "ईसीजी (ECG)",
  echocardiography: "इकोकार्डियोग्राफी (Echo)",
  "obstetric-ultrasound": "गर्भावस्था अल्ट्रासाउंड",
  "eye-biometry": "नेत्र बायोमेट्री जांच",
  "cataract-surgery": "मोतियाबिंद सर्जरी",
  "normal-delivery": "सामान्य प्रसव",
  "caesarean-delivery": "सिजेरियन प्रसव (C-section)",
  "knee-replacement": "संपूर्ण घुटना प्रत्यारोपण",
  angioplasty: "कोरोनरी एंजियोप्लास्टी",
  "dialysis-session": "डायलिसिस सत्र",
  "ent-endoscopy": "ईएनटी एंडोस्कोपी",
  "physiotherapy-session": "फ़िज़ियोथेरेपी सत्र",
  "medicines-essentials": "दवाइयाँ और आवश्यक सामग्री",
  "follow-up-visit": "फ़ॉलो-अप विज़िट",
  appendectomy: "अपेंडिक्स सर्जरी (Appendectomy)",
  "laparoscopic-cholecystectomy": "दूरबीन से पित्ताशय सर्जरी",
  "inguinal-hernia-repair": "हर्निया सर्जरी (Inguinal Hernia)",
  "abdominal-hysterectomy": "गर्भाशय सर्जरी (Hysterectomy)",
  tonsillectomy: "टॉन्सिल सर्जरी (Tonsillectomy)",
  "kidney-stone-pcnl": "गुर्दे की पथरी निकालना (PCNL)",
};

export const SERVICE_DESC_HI: Record<string, string> = {
  "general-consultation": "सामान्य लक्षणों, रोकथाम की सलाह और रेफरल के लिए जनरल फ़िज़िशियन से प्रारंभिक जांच।",
  "specialist-consultation": "विशेषज्ञ डॉक्टर से परामर्श। शुल्क विशेषज्ञता, शहर और अस्पताल के अनुसार बदलता है।",
  cbc: "लाल रक्त कोशिकाओं, श्वेत कोशिकाओं और प्लेटलेट्स की सामान्य रक्त जांच।",
  "chest-xray": "फेफड़ों और हृदय की जांच के लिए छाती का एक्स-रे।",
  "mri-brain": "मस्तिष्क का एमआरआई स्कैन। कंट्रास्ट या बेहोशी की दवा से खर्च बढ़ सकता है।",
  "ct-abdomen": "पेट के अंगों का सीटी स्कैन।",
  ecg: "हृदय की विद्युत गतिविधि दर्ज करने वाली ईसीजी जांच।",
  echocardiography: "हृदय की संरचना और कार्यप्रणाली की अल्ट्रासाउंड जांच।",
  "obstetric-ultrasound": "गर्भावस्था के दौरान किया जाने वाला अल्ट्रासाउंड।",
  "eye-biometry": "लेंस चुनने के लिए मोतियाबिंद सर्जरी से पहले आंख की माप।",
  "cataract-surgery": "मानक इंट्राऑकुलर लेंस के साथ डे-केयर या छोटी भर्ती वाली मोतियाबिंद सर्जरी।",
  "normal-delivery": "नियमित निगरानी के साथ सामान्य प्रसव। जटिलताएं और एनआईसीयू इसमें शामिल नहीं हैं।",
  "caesarean-delivery": "नियमित निगरानी के साथ सिजेरियन प्रसव। जटिलताएं और एनआईसीयू इसमें शामिल नहीं हैं।",
  "knee-replacement": "मानक इम्प्लांट और अस्पताल में भर्ती के साथ घुटना प्रत्यारोपण।",
  angioplasty: "मानक स्टेंट के साथ कोरोनरी एंजियोप्लास्टी। जटिल मामलों में खर्च अधिक हो सकता है।",
  "dialysis-session": "एक हीमोडायलिसिस सत्र (दवाइयों और जटिलता देखभाल को छोड़कर)।",
  "ent-endoscopy": "कान, नाक या गले की एंडोस्कोपी जांच।",
  "physiotherapy-session": "विशेषज्ञ की निगरानी में एक फ़िज़ियोथेरेपी सत्र।",
  "medicines-essentials": "इलाज के दौरान लगने वाली सामान्य दवाइयाँ और आवश्यक सामग्री।",
  "follow-up-visit": "एक नियमित फ़ॉलो-अप परामर्श।",
  appendectomy: "अपेंडिक्स निकालने की सर्जरी, भर्ती और सामान्य देखभाल सहित।",
  "laparoscopic-cholecystectomy": "दूरबीन विधि से पित्ताशय की थैली निकालने की सर्जरी।",
  "inguinal-hernia-repair": "ओपन या लैप्रोस्कोपिक ग्रोइन हर्निया सर्जरी (मेश खर्च अलग से दर्ज जहां लागू हो)।",
  "abdominal-hysterectomy": "सामान्य भर्ती देखभाल के साथ गर्भाशय निकालने की सर्जरी।",
  tonsillectomy: "डे-केयर या छोटी भर्ती के साथ टॉन्सिल निकालने की सर्जरी।",
  "kidney-stone-pcnl": "गुर्दे की पथरी निकालने की PCNL सर्जरी।",
};

const SERVICE_NAME_BY_EN_HI: Record<string, string> = {
  "General physician consultation": "सामान्य चिकित्सक परामर्श",
  "Specialist consultation": "विशेषज्ञ डॉक्टर परामर्श",
  "Complete blood count (CBC)": "कम्प्लीट ब्लड काउंट (CBC)",
  "Chest X-ray": "चेस्ट एक्स-रे",
  "MRI brain": "मस्तिष्क एमआरआई (MRI Brain)",
  "CT abdomen": "पेट सीटी स्कैन (CT Abdomen)",
  ECG: "ईसीजी (ECG)",
  Echocardiography: "इकोकार्डियोग्राफी (Echo)",
  "Obstetric ultrasound": "गर्भावस्था अल्ट्रासाउंड",
  "Eye biometry": "नेत्र बायोमेट्री जांच",
  "Cataract surgery": "मोतियाबिंद सर्जरी",
  "Normal delivery": "सामान्य प्रसव",
  "Caesarean delivery": "सिजेरियन प्रसव (C-section)",
  "Total knee replacement": "संपूर्ण घुटना प्रत्यारोपण",
  "Coronary angioplasty": "कोरोनरी एंजियोप्लास्टी",
  "Dialysis session": "डायलिसिस सत्र",
  "ENT endoscopy": "ईएनटी एंडोस्कोपी",
  "Physiotherapy session": "फ़िज़ियोथेरेपी सत्र",
  "Medicines & consumables": "दवाइयाँ और आवश्यक सामग्री",
  "Follow-up visit": "फ़ॉलो-अप विज़िट",
  Appendectomy: "अपेंडिक्स सर्जरी (Appendectomy)",
  "Laparoscopic cholecystectomy": "दूरबीन से पित्ताशय सर्जरी",
  "Inguinal hernia repair": "हर्निया सर्जरी (Inguinal Hernia)",
  "Abdominal hysterectomy": "गर्भाशय सर्जरी (Hysterectomy)",
  Tonsillectomy: "टॉन्सिल सर्जरी (Tonsillectomy)",
  "Kidney stone removal (PCNL)": "गुर्दे की पथरी निकालना (PCNL)",
};

export const SCHEME_AUTHORITY_HI: Record<string, string> = {
  "National Health Authority (NHA)": "राष्ट्रीय स्वास्थ्य प्राधिकरण (NHA)",
  "Ministry of Health & Family Welfare": "स्वास्थ्य एवं परिवार कल्याण मंत्रालय",
  "Employees' State Insurance Corporation": "कर्मचारी राज्य बीमा निगम (ESIC)",
  "State Health Agency": "राज्य स्वास्थ्य एजेंसी",
};

export const SCHEME_DOC_HI: Record<string, string> = {
  "Aadhaar card": "आधार कार्ड",
  "SECC / Ration card": "SECC / राशन कार्ड",
  "PM-JAY Ayushman card": "PM-JAY आयुष्मान कार्ड",
  "Aadhaar card showing age 70+": "आयु 70+ दर्शाने वाला आधार कार्ड",
  "Vaya Vandana enrollment": "वय वंदना पंजीकरण",
  "CGHS beneficiary card": "CGHS लाभार्थी कार्ड",
  "Employee / Pensioner ID": "कर्मचारी / पेंशनभोगी पहचान पत्र",
  "Referral slip (if needed)": "रेफरल पर्ची (यदि आवश्यक हो)",
  "ESIC e-Pehchan card": "ESIC ई-पहचान कार्ड",
  "Employer IP number": "नियोक्ता IP नंबर",
  "State resident proof": "राज्य निवास प्रमाण",
  "Jan Aadhaar / Ration card": "जन आधार / राशन कार्ड",
};

export const SCHEME_REASON_HI: Record<string, string> = {
  "BPL / Ration card or lower-income household indicator matches SECC/state criteria.":
    "बीपीएल / राशन कार्ड या कम पारिवारिक आय SECC/राज्य मानदंडों से मेल खाती है।",
  "Verify beneficiary status on beneficiary.nha.gov.in using Aadhaar or ration card.":
    "beneficiary.nha.gov.in पर आधार या राशन कार्ड से पात्रता की जांच करें।",
  "Senior citizens aged 70+ are eligible regardless of income under Vaya Vandana.":
    "वय वंदना योजना के अंतर्गत 70+ वर्ष के वरिष्ठ नागरिक आय की परवाह किए बिना पात्र हैं।",
  "Requires beneficiary age 70 years or above.":
    "लाभार्थी की आयु 70 वर्ष या उससे अधिक होनी चाहिए।",
  "Central government employees, pensioners, and eligible dependents qualify.":
    "केंद्र सरकार के कर्मचारी, पेंशनभोगी और पात्र आश्रित इसके लिए योग्य हैं।",
  "Limited to central government employees, pensioners, and dependents.":
    "यह केवल केंद्र सरकार के कर्मचारियों, पेंशनभोगियों और आश्रितों तक सीमित है।",
  "Active ESIC-covered worker within wage ceiling (₹21,000/month).":
    "₹21,000/माह वेतन सीमा के भीतर सक्रिय ESIC कर्मचारी।",
  "Confirm active ESIC IP status with your employer.":
    "अपने नियोक्ता से सक्रिय ESIC IP स्थिति की पुष्टि करें।",
  "Requires formal-sector employment covered under ESIC.":
    "ESIC के अंतर्गत औपचारिक क्षेत्र के रोज़गार की आवश्यकता है।",
  "Many states offer universal or low-premium resident health cover; verify on your state portal.":
    "कई राज्य निवासियों के लिए स्वास्थ्य बीमा देते हैं; अपने राज्य पोर्टल पर जांचें।",
};

export function localizeCity(city: string | null | undefined, lang: AppLanguage): string {
  if (!city) return "";
  if (lang !== "hi") return city;
  return CITY_NAMES_HI[city] ?? city;
}

export function localizeState(state: string | null | undefined, lang: AppLanguage): string {
  if (!state) return "";
  if (lang !== "hi") return state;
  return STATE_NAMES_HI[state] ?? state;
}

export function localizeProviderType(type: string, lang: AppLanguage): string {
  if (lang === "hi") return PROVIDER_TYPE_HI[type] ?? type;
  const fallback: Record<string, string> = {
    hospital: "Hospital",
    clinic: "Clinic",
    diagnostic_center: "Diagnostic centre",
    doctor: "Doctor",
  };
  return fallback[type] ?? type;
}

export function localizeServiceCategory(cat: string, lang: AppLanguage): string {
  if (lang === "hi") return SERVICE_CATEGORY_HI[cat] ?? cat;
  const fallback: Record<string, string> = {
    consultation: "Consultation",
    diagnostic: "Diagnostics",
    diagnostics: "Diagnostics",
    procedure: "Procedure / treatment",
    medicine: "Medicines",
    follow_up: "Follow-up",
    other: "Other",
  };
  return fallback[cat] ?? cat;
}

export function localizeRoomCategory(room: string, lang: AppLanguage): string {
  if (lang === "hi") return ROOM_CATEGORY_HI[room] ?? room;
  const fallback: Record<string, string> = {
    general: "General ward",
    semi_private: "Semi-private room",
    private: "Private room",
    icu: "ICU",
  };
  return fallback[room] ?? room;
}

export function localizeConfidence(conf: string, lang: AppLanguage): string {
  if (lang === "hi") return PRICE_CONFIDENCE_HI[conf] ?? conf;
  const fallback: Record<string, string> = {
    high: "High confidence",
    medium: "Medium confidence",
    low: "Low confidence",
  };
  return fallback[conf] ?? conf;
}

export function localizeSourceType(type: string, lang: AppLanguage): string {
  if (lang === "hi") return SOURCE_TYPE_HI[type] ?? type;
  const fallback: Record<string, string> = {
    synthetic_demo: "Synthetic demo dataset",
    provider_submitted: "Provider-submitted tariff",
    public_reference: "Public reference rates",
  };
  return fallback[type] ?? type;
}

export function localizeSpecialtyName(name: string, lang: AppLanguage): string {
  if (lang !== "hi") return name;
  return SPECIALTY_NAMES_HI[name] ?? name;
}

export function localizeSpecialtyDesc(desc: string, lang: AppLanguage): string {
  if (lang !== "hi") return desc;
  return SPECIALTY_DESC_HI[desc] ?? desc;
}

export function localizeServiceName(name: string, slug: string | undefined, lang: AppLanguage): string {
  if (lang !== "hi") return name;
  if (slug && SERVICE_NAMES_HI[slug]) return SERVICE_NAMES_HI[slug];
  return SERVICE_NAME_BY_EN_HI[name] ?? name;
}

export function localizeServiceDesc(desc: string, slug: string | undefined, lang: AppLanguage): string {
  if (lang !== "hi") return desc;
  if (slug && SERVICE_DESC_HI[slug]) return SERVICE_DESC_HI[slug];
  return desc;
}

export function localizeSchemeAuthority(authority: string, lang: AppLanguage): string {
  if (lang !== "hi") return authority;
  return SCHEME_AUTHORITY_HI[authority] ?? authority;
}

export function localizeSchemeDoc(doc: string, lang: AppLanguage): string {
  if (lang !== "hi") return doc;
  return SCHEME_DOC_HI[doc] ?? doc;
}

export function localizeSchemeReason(reason: string, lang: AppLanguage): string {
  if (lang !== "hi") return reason;
  if (SCHEME_REASON_HI[reason]) return SCHEME_REASON_HI[reason];
  if (reason.startsWith("Check state-specific health assurance portal in ")) {
    const state = reason
      .replace("Check state-specific health assurance portal in ", "")
      .replace(" for resident coverage.", "");
    return `${localizeState(state, "hi")} के राज्य स्वास्थ्य बीमा पोर्टल पर निवासी पात्रता की जांच करें।`;
  }
  return reason;
}

export function localizeTierLabel(tierLabel: string, lang: AppLanguage): string {
  if (lang !== "hi") return tierLabel;
  return tierLabel
    .replace("Tier I (X City)", "टियर I (X शहर)")
    .replace("Tier II (Y City)", "टियर II (Y शहर)")
    .replace("Tier III (Z City)", "टियर III (Z शहर)")
    .replace("UNVERIFIED", "असत्यापित");
}

export function localizeFreshness(text: string, lang: AppLanguage): string {
  if (lang !== "hi") return text;
  if (text === "No update recorded") return "कोई अपडेट दर्ज नहीं";
  if (text === "Updated today") return "आज अपडेट किया गया";
  if (text === "Updated yesterday") return "कल अपडेट किया गया";
  const daysMatch = text.match(/^Updated (\d+) days ago$/);
  if (daysMatch) return `${daysMatch[1]} दिन पहले अपडेट`;
  const monthsMatch = text.match(/^Updated (\d+) months? ago$/);
  if (monthsMatch) return `${monthsMatch[1]} महीने पहले अपडेट`;
  if (text.startsWith("Updated ")) return `${text.replace("Updated ", "")} को अपडेट`;
  return text;
}

export function localizeKm(text: string | null, lang: AppLanguage): string | null {
  if (!text || lang !== "hi") return text;
  return text.replace(" m away", " मी. दूर").replace(" km away", " कि.मी. दूर");
}
