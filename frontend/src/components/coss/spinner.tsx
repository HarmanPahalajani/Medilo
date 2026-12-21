// Vendored from coss UI (https://coss.com/ui, formerly Origin UI), registry item "@coss/spinner".
// Only the import alias was rewritten for this project. See ./README.md.
import { Loader2Icon } from "lucide-react";
import type React from "react";
import { cn } from "@/lib/utils";

export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof Loader2Icon>): React.ReactElement {
  return (
    <Loader2Icon
      aria-label="Loading"
      className={cn("animate-spin", className)}
      role="status"
      {...props}
    />
  );
}
