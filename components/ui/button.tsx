import type { ComponentProps } from "react";
export function Button({
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button">) {
  return (
    <button
      data-slot="button"
      type={type}
      className={
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-lime-300 px-4 text-sm font-bold text-teal-950 transition hover:bg-lime-200 disabled:pointer-events-none disabled:opacity-55 " +
        className
      }
      {...props}
    />
  );
}
