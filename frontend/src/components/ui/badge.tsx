import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-5",
  {
    variants: {
      variant: {
        default: "border-ink bg-ink text-ink-contrast",
        secondary: "border-ink/10 bg-secondary text-secondary-foreground",
        success: "border-note-mint/40 bg-note-mint/10 text-note-mint-deep",
        warning: "border-note-butter-deep/30 bg-note-butter/25 text-note-butter-deep",
        destructive: "border-note-coral/40 bg-note-coral/10 text-note-coral-deep",
        info: "border-note-sky/40 bg-note-sky/10 text-note-sky-deep",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
