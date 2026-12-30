import * as DialogPrimitive from "@radix-ui/react-dialog";

import { cn } from "@/lib/utils";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;

export function SheetContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="kalenda-host-sheet-backdrop" />
      <DialogPrimitive.Content className={cn("kalenda-host-sheet", className)} {...props}>
        <div className="kalenda-host-sheet-panel kalenda-stack">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}