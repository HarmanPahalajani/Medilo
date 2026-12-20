import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/coss/alert";
import { AI_DISCLAIMER } from "@swasthya/shared";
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

/**
 * Callout built on the vendored coss UI Alert (https://coss.com/ui).
 * coss Alert defaults to role="alert"; pass role="note" or "status" for
 * non-urgent guidance so screen readers are not interrupted unnecessarily.
 */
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
  return (
    <Callout
      tone="error"
      title={compact ? "Medical emergency? Call 108 now." : "This could be an emergency — do not wait for an app."}
      icon={<ShieldAlert aria-hidden="true" />}
      role="note"
      className={className}
    >
      {compact ? (
        <p>
          For chest pain, breathing trouble, heavy bleeding, stroke signs, fits or self-harm, call{" "}
          <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
            108
          </a>{" "}
          (ambulance) or go to the nearest emergency department.
        </p>
      ) : (
        <>
          <p>
            If you or someone else has chest pain, severe breathlessness, heavy bleeding, signs of stroke
            (face drooping, arm weakness, slurred speech), convulsions, or thoughts of self-harm, call{" "}
            <a href="tel:108" className="font-semibold text-destructive underline underline-offset-2">
              108
            </a>{" "}
            now or go to the nearest hospital emergency department.
          </p>
          <p>Do not wait for an online answer. Swasthya Setu is not an emergency service.</p>
        </>
      )}
    </Callout>
  );
}

export function MedicalDisclaimer({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <Callout tone="brand" title="Medical disclaimer" className={className} role="note">
      <p>{children ?? AI_DISCLAIMER}</p>
    </Callout>
  );
}

export function DemoDataNotice({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <Callout tone="warning" title="Synthetic demo data" className={className} role="note">
      <p>
        {children ??
          "Every provider, price and care plan in this build is synthetic demo data created to show how Swasthya Setu works. Nothing here is a real listing, real tariff or medical advice."}
      </p>
    </Callout>
  );
}
