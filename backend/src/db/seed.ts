import "../config/load-env";
import { createHash } from "node:crypto";
import { count, eq } from "drizzle-orm";
import type {
  PriceConfidence,
  ProviderType,
  RoomCategory,
  ServiceCategory,
  SourceType,
} from "@medilo/shared";
import { loadConfig } from "../config/env";
import { hashPassword } from "../lib/password";
import { createDatabase, type Database } from "./client";
import { runMigrations } from "./migrate";
import {
  appointments,
  auditEvents,
  carePlans,
  dataSources,
  plannedExpenses,
  pricingRecords,
  providerServices,
  providerSpecialties,
  providers,
  reminders,
  savedProviders,
  serviceComponents,
  services,
  specialties,
  users,
} from "./schema";

/** Deterministic UUIDs keep the demo dataset stable across re-seeds. */
function stableId(key: string): string {
  const hash = createHash("sha256").update(key).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}

const daysAgo = (days: number): Date => new Date(Date.now() - days * 86_400_000);
const daysAhead = (days: number): Date => new Date(Date.now() + days * 86_400_000);
const isoDate = (date: Date): string => date.toISOString().slice(0, 10);

export const DEMO_PATIENT_EMAIL = "patient@medilo.demo";
export const DEMO_PATIENT_PASSWORD = "PatientDemo!2026";
export const DEMO_ADMIN_EMAIL = "admin@medilo.demo";

interface SeedSpecialty {
  key: string;
  name: string;
  description: string;
}

const seedSpecialties: SeedSpecialty[] = [
  { key: "general-medicine", name: "General Medicine", description: "Everyday illness, prevention and referrals." },
  { key: "cardiology", name: "Cardiology", description: "Heart and blood-vessel conditions." },
  { key: "orthopaedics", name: "Orthopaedics", description: "Bones, joints, muscles and injuries." },
  { key: "ophthalmology", name: "Ophthalmology", description: "Eye care and vision surgery." },
  { key: "obstetrics-gynaecology", name: "Obstetrics & Gynaecology", description: "Pregnancy and women's health." },
  { key: "paediatrics", name: "Paediatrics", description: "Health care for children and adolescents." },
  { key: "ent", name: "ENT", description: "Ear, nose and throat care." },
  { key: "nephrology", name: "Nephrology", description: "Kidney care, including dialysis." },
  { key: "radiology", name: "Radiology", description: "Imaging such as X-ray, CT and MRI." },
  { key: "pathology", name: "Pathology", description: "Laboratory tests and reporting." },
  { key: "dermatology", name: "Dermatology", description: "Skin, hair and nail conditions." },
];

interface SeedService {
  key: string;
  name: string;
  category: ServiceCategory;
  description: string;
}

const seedServices: SeedService[] = [
  { key: "general-consultation", name: "General physician consultation", category: "consultation", description: "Initial assessment with a general physician for common symptoms, preventive advice and referrals." },
  { key: "specialist-consultation", name: "Specialist consultation", category: "consultation", description: "Consultation with a specialist. Fees vary by specialty, city and provider." },
  { key: "cbc", name: "Complete blood count (CBC)", category: "diagnostic", description: "A common blood test that counts red cells, white cells and platelets." },
  { key: "chest-xray", name: "Chest X-ray", category: "diagnostic", description: "A chest radiograph used for lung and heart assessment." },
  { key: "mri-brain", name: "MRI brain", category: "diagnostic", description: "Magnetic resonance imaging of the brain. Contrast or sedation can add cost." },
  { key: "ct-abdomen", name: "CT abdomen", category: "diagnostic", description: "Computed tomography of the abdomen." },
  { key: "ecg", name: "ECG", category: "diagnostic", description: "Electrocardiogram recording of the heart's electrical activity." },
  { key: "echocardiography", name: "Echocardiography", category: "diagnostic", description: "Ultrasound imaging of the heart's structure and function." },
  { key: "obstetric-ultrasound", name: "Obstetric ultrasound", category: "diagnostic", description: "Pregnancy ultrasound. May be repeated across trimesters." },
  { key: "eye-biometry", name: "Eye biometry", category: "diagnostic", description: "Pre-surgery eye measurements used for lens selection." },
  { key: "cataract-surgery", name: "Cataract surgery", category: "procedure", description: "Day-care or short-stay cataract surgery with a standard intraocular lens." },
  { key: "normal-delivery", name: "Normal delivery", category: "procedure", description: "Vaginal delivery with routine monitoring. Excludes complications and newborn intensive care." },
  { key: "caesarean-delivery", name: "Caesarean delivery", category: "procedure", description: "Caesarean section with routine monitoring. Excludes complications and newborn intensive care." },
  { key: "knee-replacement", name: "Total knee replacement", category: "procedure", description: "Total knee replacement with a standard implant and inpatient stay." },
  { key: "angioplasty", name: "Coronary angioplasty", category: "procedure", description: "Coronary angioplasty with a standard stent. Complex cases cost more." },
  { key: "dialysis-session", name: "Dialysis session", category: "procedure", description: "One haemodialysis session, excluding medicines and complication care." },
  { key: "ent-endoscopy", name: "ENT endoscopy", category: "diagnostic", description: "Endoscopic examination of the ear, nose or throat." },
  { key: "physiotherapy-session", name: "Physiotherapy session", category: "follow_up", description: "One supervised physiotherapy session." },
  { key: "medicines-essentials", name: "Medicines & consumables", category: "medicine", description: "Typical medicines and consumables for the care episode." },
  { key: "follow-up-visit", name: "Follow-up visit", category: "follow_up", description: "One routine follow-up consultation." },
  { key: "appendectomy", name: "Appendectomy", category: "procedure", description: "Surgical removal of the appendix with inpatient stay and routine post-operative recovery." },
  { key: "laparoscopic-cholecystectomy", name: "Laparoscopic cholecystectomy", category: "procedure", description: "Minimally invasive keyhole gallbladder removal with routine inpatient observation." },
  { key: "inguinal-hernia-repair", name: "Inguinal hernia repair", category: "procedure", description: "Open or laparoscopic groin hernia repair (implant mesh cost tracked separately where specified)." },
  { key: "abdominal-hysterectomy", name: "Abdominal hysterectomy", category: "procedure", description: "Surgical removal of the uterus via abdominal approach with routine inpatient recovery." },
  { key: "tonsillectomy", name: "Tonsillectomy", category: "procedure", description: "Surgical removal of the tonsils with day-care or short inpatient stay." },
  { key: "kidney-stone-pcnl", name: "Kidney stone removal (PCNL)", category: "procedure", description: "Percutaneous nephrolithotomy for unilateral kidney stone removal." },
];

interface SeedSource {
  key: string;
  name: string;
  publisher: string;
  url: string | null;
  type: SourceType;
  description: string;
  checkedDaysAgo: number;
}

const seedSources: SeedSource[] = [
  {
    key: "synthetic",
    name: "Medilo synthetic tariff dataset (demo)",
    publisher: "Hackathon demo data",
    url: null,
    type: "synthetic_demo",
    description: "Synthetic price ranges created for this demo. They are not real hospital quotes and must not be used for financial decisions.",
    checkedDaysAgo: 7,
  },
  {
    key: "provider",
    name: "Synthetic provider-style tariff sample (demo)",
    publisher: "Hackathon demo data",
    url: null,
    type: "synthetic_demo",
    description: "Invented price ranges formatted like a provider tariff for demonstration. No provider submitted these figures.",
    checkedDaysAgo: 21,
  },
  {
    key: "public",
    name: "Synthetic regional benchmark (demo)",
    publisher: "Hackathon demo data",
    url: null,
    type: "synthetic_demo",
    description: "Invented regional price ranges for demonstrating comparisons. Not based on a government, insurer or provider tariff.",
    checkedDaysAgo: 60,
  },
];

interface SeedProvider {
  key: string;
  name: string;
  type: ProviderType;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  phone: string;
  website: string | null;
  verified: boolean;
  specialties: string[];
  description: string;
  addressLine: string;
}

const seedProviders: SeedProvider[] = [
  {
    key: "arogya-care-hospital",
    name: "Arogya Care Hospital",
    type: "hospital",
    city: "Jaipur",
    state: "Rajasthan",
    pincode: "302004",
    latitude: 26.9124,
    longitude: 75.7873,
    phone: "+91 141 000 1001",
    website: null,
    verified: false,
    specialties: ["general-medicine", "cardiology", "orthopaedics", "ophthalmology"],
    description: "A multi-specialty hospital demo profile with outpatient, diagnostic and surgical services. Synthetic listing for product demonstration.",
    addressLine: "12, Civil Lines, near Ajmer Road",
  },
  {
    key: "dhanvantari-diagnostics",
    name: "Dhanvantari Diagnostics",
    type: "diagnostic_center",
    city: "Jaipur",
    state: "Rajasthan",
    pincode: "302001",
    latitude: 26.9196,
    longitude: 75.8092,
    phone: "+91 141 000 1002",
    website: null,
    verified: false,
    specialties: ["radiology", "pathology"],
    description: "A neighbourhood diagnostic centre demo profile offering blood tests and imaging with sample collection.",
    addressLine: "44, Station Road",
  },
  {
    key: "dr-meera-sharma-eye-clinic",
    name: "Dr. Meera Sharma Eye Clinic",
    type: "doctor",
    city: "Jaipur",
    state: "Rajasthan",
    pincode: "302017",
    latitude: 26.8502,
    longitude: 75.8054,
    phone: "+91 141 000 1003",
    website: null,
    verified: false,
    specialties: ["ophthalmology"],
    description: "Single-doctor eye clinic demo profile focused on outpatient eye checks and pre-surgical measurements.",
    addressLine: "7, Vaishali Nagar Main Road",
  },
  {
    key: "pink-city-eye-hospital",
    name: "Pink City Eye Hospital",
    type: "hospital",
    city: "Jaipur",
    state: "Rajasthan",
    pincode: "302015",
    latitude: 26.8851,
    longitude: 75.8125,
    phone: "+91 141 000 1004",
    website: null,
    verified: false,
    specialties: ["ophthalmology"],
    description: "A focused eye hospital demo profile offering cataract assessment and day-care surgery.",
    addressLine: "21, Tonk Road",
  },
  {
    key: "gokul-orthopaedic-clinic",
    name: "Gokul Orthopaedic Clinic",
    type: "clinic",
    city: "Jaipur",
    state: "Rajasthan",
    pincode: "302006",
    latitude: 26.9021,
    longitude: 75.7542,
    phone: "+91 141 000 1005",
    website: null,
    verified: false,
    specialties: ["orthopaedics"],
    description: "A single-specialty orthopaedic clinic demo profile with joint assessment and rehabilitation support.",
    addressLine: "9, Jawahar Nagar",
  },
  {
    key: "sahara-multispeciality-clinic",
    name: "Sahara Multispeciality Clinic",
    type: "clinic",
    city: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226010",
    latitude: 26.8467,
    longitude: 80.9462,
    phone: "+91 522 000 2001",
    website: null,
    verified: false,
    specialties: ["general-medicine", "paediatrics", "ent"],
    description: "A multi-doctor clinic demo profile with general medicine, child health and ENT outpatient care.",
    addressLine: "18, Gomti Nagar",
  },
  {
    key: "dr-rakesh-verma-cardiology-clinic",
    name: "Dr. Rakesh Verma Cardiology Clinic",
    type: "doctor",
    city: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226001",
    latitude: 26.8609,
    longitude: 80.9231,
    phone: "+91 522 000 2002",
    website: null,
    verified: false,
    specialties: ["cardiology"],
    description: "Single-doctor cardiology clinic demo profile with ECG and echocardiography support.",
    addressLine: "5, Hazratganj",
  },
  {
    key: "awadh-womens-hospital",
    name: "Awadh Women's Hospital",
    type: "hospital",
    city: "Lucknow",
    state: "Uttar Pradesh",
    pincode: "226004",
    latitude: 26.8301,
    longitude: 80.9112,
    phone: "+91 522 000 2003",
    website: null,
    verified: false,
    specialties: ["obstetrics-gynaecology", "paediatrics"],
    description: "A women's health hospital demo profile offering pregnancy care, delivery and newborn support.",
    addressLine: "31, Alambagh",
  },
  {
    key: "narmada-heart-institute",
    name: "Narmada Heart Institute",
    type: "hospital",
    city: "Indore",
    state: "Madhya Pradesh",
    pincode: "452010",
    latitude: 22.7196,
    longitude: 75.8577,
    phone: "+91 731 000 3001",
    website: null,
    verified: false,
    specialties: ["cardiology"],
    description: "A cardiac hospital demo profile with interventional cardiology and non-invasive diagnostics.",
    addressLine: "88, Vijay Nagar",
  },
  {
    key: "malwa-diagnostics",
    name: "Malwa Diagnostics",
    type: "diagnostic_center",
    city: "Indore",
    state: "Madhya Pradesh",
    pincode: "452001",
    latitude: 22.7244,
    longitude: 75.8839,
    phone: "+91 731 000 3002",
    website: null,
    verified: false,
    specialties: ["radiology", "pathology"],
    description: "A high-volume diagnostics demo profile with CT, MRI and pathology services.",
    addressLine: "3, Sapna Sangeeta Road",
  },
  {
    key: "vidarbha-kidney-centre",
    name: "Vidarbha Kidney Centre",
    type: "hospital",
    city: "Nagpur",
    state: "Maharashtra",
    pincode: "440010",
    latitude: 21.1458,
    longitude: 79.0882,
    phone: "+91 712 000 4001",
    website: null,
    verified: false,
    specialties: ["nephrology", "general-medicine"],
    description: "A kidney care hospital demo profile with a dialysis unit and nephrology outpatient clinic.",
    addressLine: "14, Dhantoli",
  },
  {
    key: "orange-city-orthopaedics",
    name: "Orange City Orthopaedics",
    type: "clinic",
    city: "Nagpur",
    state: "Maharashtra",
    pincode: "440012",
    latitude: 21.1302,
    longitude: 79.0701,
    phone: "+91 712 000 4002",
    website: null,
    verified: false,
    specialties: ["orthopaedics"],
    description: "An orthopaedic clinic demo profile with joint replacement assessment and physiotherapy.",
    addressLine: "22, Ramdaspeth",
  },
  {
    key: "kongu-womens-clinic",
    name: "Kongu Women's Clinic",
    type: "clinic",
    city: "Coimbatore",
    state: "Tamil Nadu",
    pincode: "641012",
    latitude: 11.0168,
    longitude: 76.9558,
    phone: "+91 422 000 5001",
    website: null,
    verified: false,
    specialties: ["obstetrics-gynaecology"],
    description: "A women's health clinic demo profile with pregnancy care and ultrasound. Some cost components are intentionally missing to show partial-data behaviour.",
    addressLine: "8, RS Puram",
  },
  {
    key: "kovai-eye-institute",
    name: "Kovai Eye Institute",
    type: "hospital",
    city: "Coimbatore",
    state: "Tamil Nadu",
    pincode: "641018",
    latitude: 11.0012,
    longitude: 76.9701,
    phone: "+91 422 000 5002",
    website: null,
    verified: false,
    specialties: ["ophthalmology"],
    description: "An eye hospital demo profile with cataract surgery and community screening.",
    addressLine: "19, Avinashi Road",
  },
  {
    key: "lakeview-ent-centre",
    name: "Lakeview ENT Centre",
    type: "clinic",
    city: "Bhopal",
    state: "Madhya Pradesh",
    pincode: "462016",
    latitude: 23.2599,
    longitude: 77.4126,
    phone: "+91 755 000 6001",
    website: null,
    verified: false,
    specialties: ["ent"],
    description: "An ENT clinic demo profile with endoscopy and day-care procedures.",
    addressLine: "27, Arera Colony",
  },
  {
    key: "ganga-general-hospital",
    name: "Ganga General Hospital",
    type: "hospital",
    city: "Patna",
    state: "Bihar",
    pincode: "800001",
    latitude: 25.5941,
    longitude: 85.1376,
    phone: "+91 612 000 7001",
    website: null,
    verified: false,
    specialties: ["general-medicine", "nephrology"],
    description: "A general hospital demo profile with medicine, dialysis and basic diagnostics.",
    addressLine: "56, Fraser Road",
  },
  {
    key: "surya-orthopaedic-centre",
    name: "Surya Orthopaedic Centre",
    type: "hospital",
    city: "Surat",
    state: "Gujarat",
    pincode: "395007",
    latitude: 21.1702,
    longitude: 72.8311,
    phone: "+91 261 000 8001",
    website: null,
    verified: false,
    specialties: ["orthopaedics"],
    description: "An orthopaedic hospital demo profile with joint replacement and rehabilitation.",
    addressLine: "10, Vesu Main Road",
  },
];

interface SeedPrice {
  provider: string;
  service: string;
  min: number;
  max: number;
  room?: RoomCategory;
  confidence: PriceConfidence;
  source: string;
  ageDays: number;
  notes?: string;
}

const p = (
  provider: string,
  service: string,
  min: number,
  max: number,
  confidence: PriceConfidence = "medium",
  source = "synthetic",
  ageDays = 14,
  room?: RoomCategory,
  notes?: string,
): SeedPrice => ({ provider, service, min, max, confidence, source, ageDays, room, notes });

const seedPrices: SeedPrice[] = [
  // Jaipur — Arogya Care Hospital
  p("arogya-care-hospital", "general-consultation", 350, 650, "high", "provider", 12),
  p("arogya-care-hospital", "specialist-consultation", 600, 1200, "high", "provider", 12),
  p("arogya-care-hospital", "cbc", 300, 550, "high", "provider", 12),
  p("arogya-care-hospital", "chest-xray", 450, 900, "medium", "provider", 12),
  p("arogya-care-hospital", "eye-biometry", 550, 1100, "high", "provider", 12),
  p("arogya-care-hospital", "cataract-surgery", 22000, 42000, "high", "provider", 12, undefined, "Standard lens; day-care stay."),
  p("arogya-care-hospital", "knee-replacement", 120000, 165000, "medium", "provider", 12, "general"),
  p("arogya-care-hospital", "knee-replacement", 165000, 215000, "medium", "provider", 12, "semi_private"),
  p("arogya-care-hospital", "knee-replacement", 215000, 290000, "medium", "provider", 12, "private"),
  p("arogya-care-hospital", "medicines-essentials", 1200, 3200, "medium", "provider", 12),
  p("arogya-care-hospital", "follow-up-visit", 300, 600, "high", "provider", 12),
  p("arogya-care-hospital", "physiotherapy-session", 450, 900, "medium", "provider", 12),

  // Jaipur — Dhanvantari Diagnostics
  p("dhanvantari-diagnostics", "cbc", 250, 500, "medium", "synthetic", 18),
  p("dhanvantari-diagnostics", "chest-xray", 400, 800, "medium", "synthetic", 18),
  p("dhanvantari-diagnostics", "mri-brain", 4800, 8500, "medium", "synthetic", 18),
  p("dhanvantari-diagnostics", "ct-abdomen", 3200, 6200, "medium", "synthetic", 18),

  // Jaipur — Dr. Meera Sharma Eye Clinic
  p("dr-meera-sharma-eye-clinic", "specialist-consultation", 500, 900, "medium", "public", 40),
  p("dr-meera-sharma-eye-clinic", "eye-biometry", 600, 1000, "medium", "public", 40),

  // Jaipur — Pink City Eye Hospital
  p("pink-city-eye-hospital", "specialist-consultation", 550, 1000, "high", "provider", 9),
  p("pink-city-eye-hospital", "eye-biometry", 500, 1100, "high", "provider", 9),
  p("pink-city-eye-hospital", "cataract-surgery", 19000, 38000, "high", "provider", 9, undefined, "Standard lens; premium lenses cost extra."),
  p("pink-city-eye-hospital", "medicines-essentials", 900, 2600, "medium", "provider", 9),
  p("pink-city-eye-hospital", "follow-up-visit", 250, 500, "high", "provider", 9),

  // Jaipur — Gokul Orthopaedic Clinic
  p("gokul-orthopaedic-clinic", "specialist-consultation", 450, 850, "medium", "public", 35),
  p("gokul-orthopaedic-clinic", "cbc", 280, 520, "medium", "public", 35),
  p("gokul-orthopaedic-clinic", "chest-xray", 420, 780, "medium", "public", 35),
  p("gokul-orthopaedic-clinic", "knee-replacement", 110000, 150000, "low", "public", 35, "general"),
  p("gokul-orthopaedic-clinic", "knee-replacement", 150000, 195000, "low", "public", 35, "semi_private"),
  p("gokul-orthopaedic-clinic", "physiotherapy-session", 400, 750, "medium", "public", 35),
  p("gokul-orthopaedic-clinic", "medicines-essentials", 1000, 2500, "low", "public", 35),
  p("gokul-orthopaedic-clinic", "follow-up-visit", 250, 450, "medium", "public", 35),

  // Lucknow — Sahara Multispeciality Clinic
  p("sahara-multispeciality-clinic", "general-consultation", 300, 500, "high", "provider", 15),
  p("sahara-multispeciality-clinic", "specialist-consultation", 500, 900, "high", "provider", 15),
  p("sahara-multispeciality-clinic", "cbc", 250, 500, "medium", "provider", 15),
  p("sahara-multispeciality-clinic", "ent-endoscopy", 2800, 6000, "medium", "provider", 15),
  p("sahara-multispeciality-clinic", "medicines-essentials", 800, 2200, "medium", "provider", 15),
  p("sahara-multispeciality-clinic", "follow-up-visit", 250, 500, "high", "provider", 15),

  // Lucknow — Dr. Rakesh Verma
  p("dr-rakesh-verma-cardiology-clinic", "specialist-consultation", 600, 1000, "medium", "synthetic", 20),
  p("dr-rakesh-verma-cardiology-clinic", "ecg", 250, 450, "medium", "synthetic", 20),
  p("dr-rakesh-verma-cardiology-clinic", "echocardiography", 1500, 2800, "medium", "synthetic", 20),

  // Lucknow — Awadh Women's Hospital
  p("awadh-womens-hospital", "specialist-consultation", 600, 1100, "high", "provider", 11),
  p("awadh-womens-hospital", "obstetric-ultrasound", 900, 1800, "high", "provider", 11),
  p("awadh-womens-hospital", "normal-delivery", 20000, 30000, "high", "provider", 11, "general"),
  p("awadh-womens-hospital", "normal-delivery", 30000, 45000, "high", "provider", 11, "semi_private"),
  p("awadh-womens-hospital", "normal-delivery", 45000, 68000, "high", "provider", 11, "private"),
  p("awadh-womens-hospital", "caesarean-delivery", 35000, 50000, "high", "provider", 11, "general"),
  p("awadh-womens-hospital", "caesarean-delivery", 50000, 68000, "high", "provider", 11, "semi_private"),
  p("awadh-womens-hospital", "caesarean-delivery", 68000, 95000, "high", "provider", 11, "private"),
  p("awadh-womens-hospital", "medicines-essentials", 1000, 3000, "medium", "provider", 11),
  p("awadh-womens-hospital", "follow-up-visit", 300, 600, "high", "provider", 11),

  // Indore — Narmada Heart Institute
  p("narmada-heart-institute", "specialist-consultation", 700, 1300, "high", "provider", 13),
  p("narmada-heart-institute", "ecg", 300, 550, "high", "provider", 13),
  p("narmada-heart-institute", "echocardiography", 1600, 3000, "high", "provider", 13),
  p("narmada-heart-institute", "cbc", 300, 600, "medium", "provider", 13),
  p("narmada-heart-institute", "angioplasty", 95000, 160000, "medium", "provider", 13, undefined, "Standard stent. Excludes complex or multiple-vessel intervention."),
  p("narmada-heart-institute", "medicines-essentials", 1500, 4000, "medium", "provider", 13),
  p("narmada-heart-institute", "follow-up-visit", 350, 700, "high", "provider", 13),

  // Indore — Malwa Diagnostics
  p("malwa-diagnostics", "cbc", 250, 500, "medium", "synthetic", 25),
  p("malwa-diagnostics", "chest-xray", 400, 850, "medium", "synthetic", 25),
  p("malwa-diagnostics", "mri-brain", 4500, 8000, "medium", "synthetic", 25),
  p("malwa-diagnostics", "ct-abdomen", 3000, 6000, "medium", "synthetic", 25),

  // Nagpur — Vidarbha Kidney Centre
  p("vidarbha-kidney-centre", "specialist-consultation", 500, 900, "high", "provider", 16),
  p("vidarbha-kidney-centre", "cbc", 250, 500, "medium", "provider", 16),
  p("vidarbha-kidney-centre", "dialysis-session", 1300, 2400, "high", "provider", 16, undefined, "One session. Medicines and complication care are extra."),
  p("vidarbha-kidney-centre", "medicines-essentials", 900, 2500, "medium", "provider", 16),
  p("vidarbha-kidney-centre", "follow-up-visit", 250, 500, "high", "provider", 16),

  // Nagpur — Orange City Orthopaedics
  p("orange-city-orthopaedics", "specialist-consultation", 500, 900, "medium", "synthetic", 22),
  p("orange-city-orthopaedics", "cbc", 250, 500, "medium", "synthetic", 22),
  p("orange-city-orthopaedics", "chest-xray", 450, 800, "medium", "synthetic", 22),
  p("orange-city-orthopaedics", "knee-replacement", 105000, 150000, "medium", "synthetic", 22, "general"),
  p("orange-city-orthopaedics", "knee-replacement", 150000, 200000, "medium", "synthetic", 22, "semi_private"),
  p("orange-city-orthopaedics", "knee-replacement", 200000, 265000, "medium", "synthetic", 22, "private"),
  p("orange-city-orthopaedics", "physiotherapy-session", 400, 800, "medium", "synthetic", 22),
  p("orange-city-orthopaedics", "medicines-essentials", 900, 2400, "medium", "synthetic", 22),
  p("orange-city-orthopaedics", "follow-up-visit", 250, 500, "medium", "synthetic", 22),

  // Coimbatore — Kongu Women's Clinic (intentionally missing follow-up pricing)
  p("kongu-womens-clinic", "specialist-consultation", 400, 800, "high", "provider", 17),
  p("kongu-womens-clinic", "obstetric-ultrasound", 800, 1600, "high", "provider", 17),
  p("kongu-womens-clinic", "normal-delivery", 18000, 28000, "high", "provider", 17, "general"),
  p("kongu-womens-clinic", "normal-delivery", 28000, 40000, "high", "provider", 17, "semi_private"),
  p("kongu-womens-clinic", "medicines-essentials", 700, 2000, "medium", "provider", 17),

  // Coimbatore — Kovai Eye Institute
  p("kovai-eye-institute", "specialist-consultation", 500, 900, "high", "provider", 19),
  p("kovai-eye-institute", "eye-biometry", 550, 1000, "high", "provider", 19),
  p("kovai-eye-institute", "cataract-surgery", 18000, 36000, "high", "provider", 19),
  p("kovai-eye-institute", "medicines-essentials", 800, 2400, "medium", "provider", 19),
  p("kovai-eye-institute", "follow-up-visit", 250, 450, "high", "provider", 19),

  // Bhopal — Lakeview ENT Centre
  p("lakeview-ent-centre", "specialist-consultation", 450, 850, "medium", "public", 45),
  p("lakeview-ent-centre", "cbc", 250, 500, "medium", "public", 45),
  p("lakeview-ent-centre", "ent-endoscopy", 2600, 5500, "medium", "public", 45),
  p("lakeview-ent-centre", "medicines-essentials", 800, 2200, "medium", "public", 45),
  p("lakeview-ent-centre", "follow-up-visit", 200, 450, "medium", "public", 45),

  // Patna — Ganga General Hospital
  p("ganga-general-hospital", "general-consultation", 250, 450, "medium", "public", 55),
  p("ganga-general-hospital", "specialist-consultation", 500, 900, "medium", "public", 55),
  p("ganga-general-hospital", "cbc", 200, 450, "medium", "public", 55),
  p("ganga-general-hospital", "dialysis-session", 1200, 2200, "medium", "public", 55),
  p("ganga-general-hospital", "medicines-essentials", 700, 2000, "medium", "public", 55),
  p("ganga-general-hospital", "follow-up-visit", 200, 400, "medium", "public", 55),

  // Surat — Surya Orthopaedic Centre
  p("surya-orthopaedic-centre", "specialist-consultation", 550, 1000, "high", "provider", 14),
  p("surya-orthopaedic-centre", "cbc", 300, 550, "high", "provider", 14),
  p("surya-orthopaedic-centre", "chest-xray", 450, 900, "high", "provider", 14),
  p("surya-orthopaedic-centre", "knee-replacement", 115000, 155000, "high", "provider", 14, "general"),
  p("surya-orthopaedic-centre", "knee-replacement", 155000, 205000, "high", "provider", 14, "semi_private"),
  p("surya-orthopaedic-centre", "knee-replacement", 205000, 275000, "high", "provider", 14, "private"),
  p("surya-orthopaedic-centre", "physiotherapy-session", 450, 850, "high", "provider", 14),
  p("surya-orthopaedic-centre", "medicines-essentials", 1000, 2600, "medium", "provider", 14),
  p("surya-orthopaedic-centre", "follow-up-visit", 250, 550, "high", "provider", 14),
];

const seedComponents: Array<{ parent: string; component: string; quantity: number; note?: string }> = [
  { parent: "cataract-surgery", component: "specialist-consultation", quantity: 1, note: "Pre-operative assessment" },
  { parent: "cataract-surgery", component: "eye-biometry", quantity: 1, note: "Lens measurement" },
  { parent: "cataract-surgery", component: "medicines-essentials", quantity: 1 },
  { parent: "cataract-surgery", component: "follow-up-visit", quantity: 1 },
  { parent: "normal-delivery", component: "specialist-consultation", quantity: 1 },
  { parent: "normal-delivery", component: "obstetric-ultrasound", quantity: 2, note: "Typical pregnancy scans" },
  { parent: "normal-delivery", component: "medicines-essentials", quantity: 1 },
  { parent: "normal-delivery", component: "follow-up-visit", quantity: 1 },
  { parent: "caesarean-delivery", component: "specialist-consultation", quantity: 1 },
  { parent: "caesarean-delivery", component: "obstetric-ultrasound", quantity: 2 },
  { parent: "caesarean-delivery", component: "medicines-essentials", quantity: 1 },
  { parent: "caesarean-delivery", component: "follow-up-visit", quantity: 1 },
  { parent: "knee-replacement", component: "specialist-consultation", quantity: 1 },
  { parent: "knee-replacement", component: "cbc", quantity: 1, note: "Pre-operative blood work" },
  { parent: "knee-replacement", component: "chest-xray", quantity: 1, note: "Pre-operative fitness check" },
  { parent: "knee-replacement", component: "physiotherapy-session", quantity: 4, note: "Typical initial rehabilitation" },
  { parent: "knee-replacement", component: "medicines-essentials", quantity: 1 },
  { parent: "knee-replacement", component: "follow-up-visit", quantity: 1 },
  { parent: "angioplasty", component: "specialist-consultation", quantity: 1 },
  { parent: "angioplasty", component: "ecg", quantity: 1 },
  { parent: "angioplasty", component: "echocardiography", quantity: 1 },
  { parent: "angioplasty", component: "medicines-essentials", quantity: 1 },
  { parent: "angioplasty", component: "follow-up-visit", quantity: 1 },
  { parent: "dialysis-session", component: "specialist-consultation", quantity: 1 },
  { parent: "dialysis-session", component: "cbc", quantity: 1 },
  { parent: "ent-endoscopy", component: "specialist-consultation", quantity: 1 },
  { parent: "ent-endoscopy", component: "cbc", quantity: 1 },
  { parent: "appendectomy", component: "specialist-consultation", quantity: 1 },
  { parent: "appendectomy", component: "cbc", quantity: 1 },
  { parent: "appendectomy", component: "follow-up-visit", quantity: 1 },
  { parent: "laparoscopic-cholecystectomy", component: "specialist-consultation", quantity: 1 },
  { parent: "laparoscopic-cholecystectomy", component: "cbc", quantity: 1 },
  { parent: "laparoscopic-cholecystectomy", component: "ecg", quantity: 1 },
  { parent: "laparoscopic-cholecystectomy", component: "follow-up-visit", quantity: 1 },
  { parent: "inguinal-hernia-repair", component: "specialist-consultation", quantity: 1 },
  { parent: "inguinal-hernia-repair", component: "cbc", quantity: 1 },
  { parent: "inguinal-hernia-repair", component: "ecg", quantity: 1 },
  { parent: "inguinal-hernia-repair", component: "follow-up-visit", quantity: 1 },
  { parent: "abdominal-hysterectomy", component: "specialist-consultation", quantity: 1 },
  { parent: "abdominal-hysterectomy", component: "cbc", quantity: 1 },
  { parent: "abdominal-hysterectomy", component: "ecg", quantity: 1 },
  { parent: "abdominal-hysterectomy", component: "follow-up-visit", quantity: 1 },
  { parent: "tonsillectomy", component: "specialist-consultation", quantity: 1 },
  { parent: "tonsillectomy", component: "cbc", quantity: 1 },
  { parent: "tonsillectomy", component: "follow-up-visit", quantity: 1 },
  { parent: "kidney-stone-pcnl", component: "specialist-consultation", quantity: 1 },
  { parent: "kidney-stone-pcnl", component: "cbc", quantity: 1 },
  { parent: "kidney-stone-pcnl", component: "chest-xray", quantity: 1 },
  { parent: "kidney-stone-pcnl", component: "follow-up-visit", quantity: 1 },
];

export interface SeedResult {
  seeded: boolean;
  providers: number;
  services: number;
  pricingRecords: number;
}

export async function seedDatabase(
  db: Database,
  options: { adminPassword: string } = { adminPassword: "AdminDemo!2026" },
): Promise<SeedResult> {
  const adminHash = await hashPassword(options.adminPassword);
  const patientHash = await hashPassword(DEMO_PATIENT_PASSWORD);

  const specialtyIds = new Map(seedSpecialties.map((s) => [s.key, stableId(`specialty:${s.key}`)]));
  const serviceIds = new Map(seedServices.map((s) => [s.key, stableId(`service:${s.key}`)]));
  const providerIds = new Map(seedProviders.map((s) => [s.key, stableId(`provider:${s.key}`)]));
  const sourceIds = new Map(seedSources.map((s) => [s.key, stableId(`source:${s.key}`)]));
  const adminId = stableId("user:admin");
  const patientId = stableId("user:patient");
  const planId = stableId("care-plan:demo-cataract");

  const [beforeProviders] = await db
    .select({ value: count() })
    .from(providers)
    .where(eq(providers.isDemo, true));
  const alreadySeeded = (beforeProviders?.value ?? 0) >= seedProviders.length;

  await db.transaction(async (tx) => {
    await tx
      .insert(users)
      .values({
        id: adminId,
        email: DEMO_ADMIN_EMAIL,
        passwordHash: adminHash,
        fullName: "Demo Admin",
        role: "admin",
        isDemo: true,
        consentAt: daysAgo(30),
      })
      .onConflictDoUpdate({
        target: users.id,
        set: { passwordHash: adminHash },
      });

    await tx
      .insert(users)
      .values({
        id: patientId,
        email: DEMO_PATIENT_EMAIL,
        passwordHash: patientHash,
        fullName: "Ananya (demo patient)",
        role: "patient",
        isDemo: true,
        consentAt: daysAgo(20),
      })
      .onConflictDoNothing();

    await tx
      .insert(specialties)
      .values(
        seedSpecialties.map((s) => ({
          id: specialtyIds.get(s.key)!,
          slug: s.key,
          name: s.name,
          description: s.description,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(services)
      .values(
        seedServices.map((s) => ({
          id: serviceIds.get(s.key)!,
          slug: s.key,
          name: s.name,
          category: s.category,
          description: s.description,
          isDemo: true,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(serviceComponents)
      .values(
        seedComponents.map((c) => ({
          id: stableId(`component:${c.parent}:${c.component}`),
          parentServiceId: serviceIds.get(c.parent)!,
          componentServiceId: serviceIds.get(c.component)!,
          quantity: c.quantity,
          note: c.note ?? null,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(dataSources)
      .values(
        seedSources.map((s) => ({
          id: sourceIds.get(s.key)!,
          name: s.name,
          publisher: s.publisher,
          url: s.url,
          type: s.type,
          description: s.description,
          lastVerifiedAt: daysAgo(s.checkedDaysAgo),
          isDemo: true,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(providers)
      .values(
        seedProviders.map((s) => ({
          id: providerIds.get(s.key)!,
          slug: s.key,
          name: s.name,
          type: s.type,
          description: s.description,
          addressLine: s.addressLine,
          city: s.city,
          state: s.state,
          pincode: s.pincode,
          latitude: s.latitude,
          longitude: s.longitude,
          phone: s.phone,
          website: s.website,
          verified: s.verified,
          active: true,
          isDemo: true,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(providerSpecialties)
      .values(
        seedProviders.flatMap((provider) =>
          provider.specialties.map((specialtyKey) => ({
            providerId: providerIds.get(provider.key)!,
            specialtyId: specialtyIds.get(specialtyKey)!,
          })),
        ),
      )
      .onConflictDoNothing();

    const offeredPairs = new Map<string, { providerId: string; serviceId: string }>();
    for (const price of seedPrices) {
      const key = `${price.provider}:${price.service}`;
      if (!offeredPairs.has(key)) {
        offeredPairs.set(key, {
          providerId: providerIds.get(price.provider)!,
          serviceId: serviceIds.get(price.service)!,
        });
      }
    }
    await tx
      .insert(providerServices)
      .values(
        [...offeredPairs.values()].map((pair) => ({
          id: stableId(`offering:${pair.providerId}:${pair.serviceId}`),
          ...pair,
        })),
      )
      .onConflictDoNothing();

    await tx
      .insert(pricingRecords)
      .values(
        seedPrices.map((price) => ({
          id: stableId(
            `price:${price.provider}:${price.service}:${price.room ?? "none"}:${price.min}:${price.max}`,
          ),
          providerId: providerIds.get(price.provider)!,
          serviceId: serviceIds.get(price.service)!,
          roomCategory: price.room ?? null,
          minPrice: price.min,
          maxPrice: price.max,
          confidence: price.confidence,
          sourceId: sourceIds.get(price.source)!,
          effectiveFrom: isoDate(daysAgo(180)),
          effectiveTo: null,
          lastUpdatedAt: daysAgo(price.ageDays),
          notes: price.notes ?? null,
          active: true,
          isDemo: true,
        })),
      )
      .onConflictDoNothing();

    if (!alreadySeeded) {
      await tx
        .insert(savedProviders)
        .values([
          { userId: patientId, providerId: providerIds.get("arogya-care-hospital")! },
          { userId: patientId, providerId: providerIds.get("dhanvantari-diagnostics")! },
        ])
        .onConflictDoNothing();

      await tx
        .insert(carePlans)
        .values({
          id: planId,
          userId: patientId,
          title: "Cataract care journey (demo)",
          notes:
            "Synthetic demo plan showing appointments, tests, expenses and reminders. Not medical advice.",
          status: "active",
        })
        .onConflictDoNothing();

      const appointmentOne = stableId("appointment:demo-eye-check");
      const appointmentTwo = stableId("appointment:demo-surgery");
      await tx
        .insert(appointments)
        .values([
          {
            id: appointmentOne,
            carePlanId: planId,
            providerId: providerIds.get("pink-city-eye-hospital")!,
            serviceId: serviceIds.get("eye-biometry")!,
            title: "Pre-surgery eye measurements",
            scheduledAt: daysAhead(5),
            status: "planned",
            notes: "Bring current glasses and any previous eye records.",
          },
          {
            id: appointmentTwo,
            carePlanId: planId,
            providerId: providerIds.get("arogya-care-hospital")!,
            serviceId: serviceIds.get("cataract-surgery")!,
            title: "Cataract surgery discussion",
            scheduledAt: daysAhead(20),
            status: "planned",
            notes: "Confirm lens choice, fasting instructions and a ride home.",
          },
        ])
        .onConflictDoNothing();

      await tx
        .insert(plannedExpenses)
        .values([
          {
            id: stableId("expense:demo-consult"),
            carePlanId: planId,
            appointmentId: appointmentOne,
            label: "Eye consultation",
            amount: 700,
            category: "consultation",
            status: "paid",
          },
          {
            id: stableId("expense:demo-biometry"),
            carePlanId: planId,
            appointmentId: appointmentOne,
            label: "Eye biometry",
            amount: 900,
            category: "diagnostics",
            status: "planned",
          },
          {
            id: stableId("expense:demo-surgery"),
            carePlanId: planId,
            appointmentId: appointmentTwo,
            label: "Cataract surgery (indicative budget)",
            amount: 38000,
            category: "procedure",
            status: "planned",
          },
        ])
        .onConflictDoNothing();

      await tx
        .insert(reminders)
        .values([
          {
            id: stableId("reminder:demo-records"),
            carePlanId: planId,
            title: "Keep previous prescriptions and glasses ready",
            dueAt: daysAhead(3),
            completed: false,
          },
          {
            id: stableId("reminder:demo-transport"),
            carePlanId: planId,
            title: "Arrange transport home after surgery",
            dueAt: daysAhead(19),
            completed: false,
          },
        ])
        .onConflictDoNothing();

      await tx
        .insert(auditEvents)
        .values({
          id: stableId("audit:demo-seed"),
          actorUserId: adminId,
          action: "dataset.seed",
          entityType: "dataset",
          entityId: "demo-v1",
          before: null,
          after: {
            note: "Synthetic demo dataset loaded",
            providers: seedProviders.length,
            pricingRecords: seedPrices.length,
          },
        })
        .onConflictDoNothing();
    }
  });

  return {
    seeded: !alreadySeeded,
    providers: seedProviders.length,
    services: seedServices.length,
    pricingRecords: seedPrices.length,
  };
}

async function main(): Promise<void> {
  const config = loadConfig();
  if (!config.seedDemoOnStart) {
    console.log("[db] SEED_DEMO_ON_START is false; skipping demo dataset seed");
    return;
  }
  const handle = createDatabase({ dataDir: config.dataDir, sql: config.sql });
  try {
    if (handle.mode === "pglite") {
      await runMigrations(handle.db);
    }
    const result = await seedDatabase(handle.db, { adminPassword: config.seedAdminPassword });
    console.log(
      `[db] idempotent seed complete (${handle.mode}): seeded=${result.seeded}, providers=${result.providers}, services=${result.services}, pricingRecords=${result.pricingRecords}`,
    );
  } finally {
    await handle.close();
  }
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("/src/db/seed.ts");
if (isDirectRun) {
  main().catch((error) => {
    console.error("[db] seed failed:", error);
    process.exitCode = 1;
  });
}
