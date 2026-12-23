"use client";
import Link from "next/link";
import type { ComponentProps } from "react";
import { navigate } from "@/engine/navigation";

/** An ordinary link that asks the transition to carry it. */
export function Go({ onClick, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      scroll={false}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        void navigate(String(props.href));
      }}
    />
  );
}
