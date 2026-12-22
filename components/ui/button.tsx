import type { ComponentProps } from "react";

const variants = {
  primary: "bg-ink text-white hover:bg-ink/85",
  accent: "bg-accent text-ink hover:bg-[#ff9747]",
  outline: "border border-line bg-white text-ink hover:border-muted",
  ghost: "text-ink hover:bg-ink/5",
};

export function Button({
  className = "",
  type = "button",
  variant = "primary",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return (
    <button
      data-slot="button"
      type={type}
      className={
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:shrink-0 " +
        variants[variant] +
        " " +
        className
      }
      {...props}
    />
  );
}
