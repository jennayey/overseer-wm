"use client";

// Small pieces the dashboard screens share, made from the Overseer UI kit.

import { Button } from "@overseer/ui/button";
import { Card } from "@overseer/ui/card";
import { Checkbox } from "@overseer/ui/checkbox";
import { cn } from "@overseer/ui/utils";

export function Panel({ inset, className, ...props }) {
  return <Card className={cn("grid grid-cols-[minmax(0,1fr)] content-start gap-3 p-4 shadow-none", inset && "bg-muted/50 p-3", className)} {...props} />;
}

/** The section heading inside a panel. */
export function Heading({ className, ...props }) {
  return <h2 className={cn("text-sm font-semibold", className)} {...props} />;
}

const labelClass = "text-sm font-medium";

/** A label above one input. */
export function Field({ label, className, children }) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

/** A label above a group of controls, such as chips. */
export function Group({ label, className, children }) {
  return (
    <div role="group" aria-label={label} className={cn("grid gap-1.5", className)}>
      <span className={labelClass}>{label}</span>
      {children}
    </div>
  );
}

export function Check({ checked, onChange, disabled, children, className, ...props }) {
  return (
    <label className={cn("flex items-center gap-2 text-sm", className)}>
      <Checkbox checked={checked} disabled={disabled} onCheckedChange={(v) => onChange(v === true)} {...props} />
      {children}
    </label>
  );
}

/** Pick any number of options. */
export function Chips({ options, value, onChange }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <Button key={o} type="button" size="sm" variant={value.includes(o) ? "default" : "outline"} aria-pressed={value.includes(o)} className="rounded-full" onClick={() => toggle(o)}>
          {o}
        </Button>
      ))}
      {!options.length && <Hint>None set up yet.</Hint>}
    </div>
  );
}

export function Hint({ className, ...props }) {
  return <span className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

export function Problem({ children }) {
  return <p role="alert" className="rounded-md border bg-card border-foreground px-3 py-2 text-sm font-medium">{children}</p>;
}

export function Note({ children }) {
  return <p role="status" className="rounded-md bg-secondary px-3 py-2 text-sm font-medium">{children}</p>;
}
