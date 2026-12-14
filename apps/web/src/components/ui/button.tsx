import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils";

type Props = ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ className, type = "button", ...props }: Props) {
  return (
    <button
      type={type}
      className={cn("kalenda-btn kalenda-btn-secondary", className)}
      {...props}
    />
  );
}