import { cn } from "@skateshop/ui/lib/utils";

export function LogoMark({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-5.5", className)}
      {...props}
    >
      <path
        d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect
        x="4"
        y="8"
        width="16"
        height="13"
        rx="3.5"
        className="fill-foreground"
      />
      <circle cx="9.25" cy="12.5" r="1.25" className="fill-background" />
      <circle cx="14.75" cy="12.5" r="1.25" className="fill-background" />
    </svg>
  );
}
