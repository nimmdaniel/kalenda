import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("kalenda-booking-skeleton", className)}
      aria-hidden="true"
      {...props}
    />
  );
}