import { z } from "zod";

export const preVisitKitQuerySchema = z.object({
  serviceId: z.uuid().optional(),
  providerId: z.uuid().optional(),
  language: z.enum(["en", "hi"]).default("en"),
});

export type PreVisitKitQuery = z.infer<typeof preVisitKitQuerySchema>;

export interface PreVisitKitItem {
  id: string;
  category: "documents" | "questions" | "financial" | "clinical_prep";
  labelEn: string;
  labelHi: string;
  required: boolean;
}

export interface PreVisitKitResponse {
  serviceName: string;
  providerName: string | null;
  items: PreVisitKitItem[];
  disclaimer: string;
}

export const DEFAULT_PRE_VISIT_ITEMS: PreVisitKitItem[] = [
  {
    id: "gov-id",
    category: "documents",
    labelEn: "Government photo ID (Aadhaar / Voter ID / PAN) & Ayushman / insurance card",
    labelHi: "सरकारी फोटो पहचान पत्र (आधार / वोटर आईडी) और आयुष्मान / बीमा कार्ड",
    required: true,
  },
  {
    id: "prior-records",
    category: "documents",
    labelEn: "Previous prescriptions, discharge summaries, and recent lab/imaging reports",
    labelHi: "पिछले पर्चे, डिस्चार्ज सारांश और हाल की जांच रिपोर्ट",
    required: true,
  },
  {
    id: "med-list",
    category: "clinical_prep",
    labelEn: "Written list of current medicines, allergies, and chronic conditions",
    labelHi: "वर्तमान दवाओं, एलर्जी और पुरानी बीमारियों की लिखित सूची",
    required: true,
  },
  {
    id: "q-itemized",
    category: "questions",
    labelEn: "Ask: What is included in the package vs. billed separately (implants, consumables, ICU)?",
    labelHi: "पूछें: पैकेज में क्या शामिल है और अलग से क्या जुड़ेगा (इम्प्लांट, दवाएं, ICU)?",
    required: true,
  },
  {
    id: "q-room",
    category: "financial",
    labelEn: "Ask: How does room category (general vs. private) change doctor & procedure fees?",
    labelHi: "पूछें: कमरे की श्रेणी (जनरल बनाम प्राइवेट) बदलने से फीस कितनी बदलती है?",
    required: true,
  },
  {
    id: "q-cashless",
    category: "financial",
    labelEn: "Confirm PM-JAY / CGHS / ESI / cashless desk pre-authorization before admission",
    labelHi: "भर्ती से पहले PM-JAY / CGHS / ESI / कैशलेस डेस्क से पूर्व-स्वीकृति की पुष्टि करें",
    required: false,
  },
];
