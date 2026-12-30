import type { HTMLAttributes } from "react";

import { cn } from "@/lib/utils";

export function Alert({ className, role = "alert", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("kalenda-panel-muted kalenda-error", className)} role={role} {...props} />;
}