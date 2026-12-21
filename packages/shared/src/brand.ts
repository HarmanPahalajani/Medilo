export const APP_NAME = "Medilo";
export const APP_TAGLINE = "Know the real cost of care.";
export const APP_TAGLINE_HI = "इलाज की असली कीमत जानें।";

export const ROUTES = {
  home: "/",
  providers: "/providers",
  estimator: "/estimator",
  assistant: "/assistant",
  carePlan: "/care-plan",
  savedProviders: "/saved-providers",
  privacy: "/privacy",
  login: "/login",
  register: "/register",
  admin: "/admin",
  emergency: "/emergency",
  billAudit: "/bill-audit",
  reports: "/reports",
  schemes: "/schemes",
  profile: "/profile",
} as const;

export const DEMO_PATIENT_ACCOUNT = {
  email: "patient@medilo.demo",
  password: "PatientDemo!2026",
  label: "Demo patient (synthetic)",
} as const;
