"use client";

import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/coss/alert";
import { AI_DISCLAIMER } from "@medilo/shared";
import { useLanguage } from "@/lib/language-context";
import { cn } from "@/lib/utils";

export type CalloutTone = "info" | "success" | "warning" | "error" | "brand";

const TONE_TO_ALERT: Record<CalloutTone, "default" | "error" | "info" | "success" | "warning"> = {
  info: "info",
  success: "success",
  warning: "warning",
  error: "error",
  brand: "default",
};

const TONE_ICONS: Record<CalloutTone, ReactNode> = {
  info: <Info aria-hidden="true" />,
  success: <CheckCircle2 aria-hidden="true" />,
  warning: <AlertTriangle aria-hidden="true" />,
  error: <AlertTriangle aria-hidden="true" />,
  brand: <Info aria-hidden="true" />,
};

export interface CalloutProps {
  tone?: CalloutTone;
  title?: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
  role?: "alert" | "status" | "note";
}

export function Callout({ tone = "info", title, children, icon, className, role }: CalloutProps) {
  return (
    <Alert
      variant={TONE_TO_ALERT[tone]}
      role={role ?? (tone === "error" ? "alert" : "note")}
      className={cn(
        "gap-x-3 px-4 py-3.5 text-sm",
        tone === "brand" && "border-primary/20 bg-sage text-foreground [&>svg]:text-primary",
        className,
      )}
    >
      {icon ?? TONE_ICONS[tone]}
      {title ? <AlertTitle className="text-sm font-semibold text-foreground">{title}</AlertTitle> : null}
      {children ? (
        <AlertDescription className="gap-1.5 text-sm leading-relaxed text-ink-soft">
          {children}
        </AlertDescription>
      ) : null}
    </Alert>
  );
}

export function EmergencyCallout({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  return (
    <Callout
      tone="error"
      title={
        compact
          ? hi
            ? "मेडिकल इमरजेंसी? तुरंत 108 पर कॉल करें।"
            : "Medical emergency? Call 108 now."
          : hi
            ? "यह आपातकालीन स्थिति हो सकती है — ऐप का इंतजार न करें।"
            : "This could be an emergency — do not wait for an app."
      }
      icon={<ShieldAlert aria-hidden="true" />}
      role="note"
      className={className}
    >
      {compact ? (
        <p>
          {hi ? (
            <>
              सीने में दर्द, सांस लेने में तकलीफ़, भारी रक्तस्राव, स्ट्रोक के लक्षण, दौरे या खुद को नुकसान पहुंचाने के
              विचार होने पर तुरंत{" "}
              <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                108
              </a>{" "}
              (एम्बुलेंस) पर कॉल करें या नजदीकी आपातकालीन विभाग जाएं।
            </>
          ) : (
            <>
              For chest pain, breathing trouble, heavy bleeding, stroke signs, fits or self-harm, call{" "}
              <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                108
              </a>{" "}
              (ambulance) or go to the nearest emergency department.
            </>
          )}
        </p>
      ) : (
        <>
          <p>
            {hi ? (
              <>
                यदि आपको या किसी अन्य व्यक्ति को सीने में दर्द, सांस लेने में गंभीर तकलीफ़, भारी रक्तस्राव, स्ट्रोक के
                लक्षण (चेहरा झुकना, हाथ में कमजोरी, बोली लटपटाना), दौरे या खुद को नुकसान पहुंचाने के विचार हों, तो तुरंत{" "}
                <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                  108
                </a>{" "}
                पर कॉल करें या नजदीकी अस्पताल के आपातकालीन विभाग जाएं।
              </>
            ) : (
              <>
                If you or someone else has chest pain, severe breathlessness, heavy bleeding, signs of stroke
                (face drooping, arm weakness, slurred speech), convulsions, or thoughts of self-harm, call{" "}
                <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
                  108
                </a>{" "}
                now or go to the nearest hospital emergency department.
              </>
            )}
          </p>
          <p>
            {hi
              ? "ऑनलाइन उत्तर का इंतजार न करें। Medilo कोई आपातकालीन सेवा नहीं है।"
              : "Do not wait for an online answer. Medilo is not an emergency service."}
          </p>
        </>
      )}
    </Callout>
  );
}

export function MedicalDisclaimer({ className, children }: { className?: string; children?: ReactNode }) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const defaultHi =
    "यह केवल सामान्य देखभाल और खर्च मार्गदर्शन के लिए है — किसी बीमारी का निदान, दवा की सलाह या आपातकालीन चिकित्सा सेवा नहीं है।";
  return (
    <Callout
      tone="brand"
      title={hi ? "चिकित्सा अस्वीकरण" : "Medical disclaimer"}
      className={className}
      role="note"
    >
      <p>{children ?? (hi ? defaultHi : AI_DISCLAIMER)}</p>
    </Callout>
  );
}

export function DemoDataNotice({ className, children }: { className?: string; children?: ReactNode }) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  return (
    <Callout
      tone="warning"
      title={hi ? "सिंथेटिक डेमो डेटा" : "Synthetic demo data"}
      className={className}
      role="note"
    >
      <p>
        {children ??
          (hi
            ? "इस बिल्ड में प्रत्येक अस्पताल, दर और देखभाल योजना Medilo को दिखाने के लिए बनाया गया सिंथेटिक डेमो डेटा है। यह वास्तविक सूची, दर या चिकित्सा सलाह नहीं है।"
            : "Every provider, price and care plan in this build is synthetic demo data created to show how Medilo works. Nothing here is a real listing, real tariff or medical advice.")}
      </p>
    </Callout>
  );
}
