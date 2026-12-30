import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva("kalenda-btn", {
  variants: {
    variant: {
      default: "kalenda-btn-secondary",
      primary: "kalenda-btn-primary",
      danger: "kalenda-btn-danger",
    },
  },
  defaultVariants: { variant: "default" },
});

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, type = "button", variant, ...props }: Props) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}