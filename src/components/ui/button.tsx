import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 ease-out active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-brand text-white shadow-sm hover:-translate-y-px hover:bg-brand-dark hover:shadow-glow",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent/80 dark:hover:bg-accent",
        soft: "bg-brand/10 text-brand hover:bg-brand/15 dark:bg-brand/15 dark:hover:bg-brand/25",
        ghost: "hover:bg-secondary",
        outline: "border border-input bg-card hover:-translate-y-px hover:bg-secondary hover:shadow-sm",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        link: "text-brand underline-offset-4 hover:underline",
        success: "bg-emerald-500 text-white hover:-translate-y-px hover:bg-emerald-600 hover:shadow-md",
        gradient: "bg-brand-gradient text-white shadow-glow hover:-translate-y-px hover:brightness-110",
      },
      size: { default: "h-10 px-5", sm: "h-8 px-3.5 text-xs", lg: "h-12 px-7 text-base", icon: "h-10 w-10" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
});
Button.displayName = "Button";
export { Button, buttonVariants };
