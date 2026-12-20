# Medilo — Privacy, Safety & Security

## 1. Medical & Cost Safety Guardrails
- **No Medical Diagnosis or Prescribing:** The AI assistant, care guide, and report summarizer explicitly state they provide healthcare navigation and informational summaries only—never diagnosis, dosing, or treatment prescriptions.
- **Emergency Guardrails:** Red-flag symptoms in chat or reports trigger immediate Indian emergency helpline notices (`112` / `108`) and link to `/emergency`.
- **Transparent Indicative Pricing:** Every estimate includes source provenance, confidence (`low`/`medium`/`high`), last-updated date, and flags missing components instead of inventing numbers.

## 2. Privacy & Data Minimization
- **PII Scrubbing (`scrubPii`):** Aadhaar numbers, PAN IDs, Indian phone numbers, and email addresses are regex-redacted before persisting bill audits or report summaries.
- **Cross-User Isolation:** Every user-owned resource (`care_plans`, `family_profiles`, `bill_audits`, `report_summaries`, `saved_providers`) is strictly scoped by `userId = authenticatedUser.id` on the server.
- **Log Redaction & Minimal Telemetry:** Fastify logs redact `cookie`, `authorization`, and `set-cookie` headers and strip query strings from request logs.
- **Consent & Deletion:** Users provide explicit consent at registration and can export or delete their account and care data from `/privacy`.

## 3. Authentication & Network Hardening
- **Web:** `HttpOnly`, `SameSite=Lax`, `Secure` (in production) `medilo_session` JWT cookies with CSRF origin checks on mutating methods.
- **Mobile:** `Authorization: Bearer` JWT stored in `expo-secure-store`.
- **Proxy Hardening:** Rightmost non-empty `X-Forwarded-For` hop prevents client IP spoofing on rate-limited endpoints.
- **Minimal Env Surface:** AI uses only `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`; zero paid map keys.
