import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva("kalenda-status", {
  variants: {
    variant: {
      default: "",
      ok: "kalenda-status-ok",
      danger: "kalenda-status-danger",
      warn: "kalenda-status-warn",
    },
  },
  defaultVariants: { variant: "default" },
});

type Props = HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: Props) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}