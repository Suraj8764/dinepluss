import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex min-h-6 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-md border border-transparent px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/90",
        secondary:
          "bg-surface-elevated border-border text-foreground [a]:hover:border-copper-highlight",
        destructive:
          "bg-destructive/15 border-destructive/30 text-destructive focus-visible:ring-destructive/20",
        outline:
          "border-border text-foreground [a]:hover:bg-surface-elevated",
        ghost:
          "hover:bg-surface-elevated hover:text-muted-foreground",
        link: "text-copper underline-offset-4 hover:underline",
        pending: "bg-warning/15 border-warning/30 text-warning-foreground",
        acknowledged: "bg-info/15 border-info/30 text-info-foreground",
        acknowledgedSolid: "bg-info text-primary-foreground",
        success: "bg-success/15 border-success/30 text-success-foreground",
        successSolid: "bg-success text-primary-foreground",
        error: "bg-destructive/15 border-destructive/30 text-destructive",
        copper: "bg-surface-elevated border-copper-highlight/40 text-copper",
        pill: "rounded-full bg-surface-elevated border-border text-muted-foreground px-2.5 py-0.5",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
