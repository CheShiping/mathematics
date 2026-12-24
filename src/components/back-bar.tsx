"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BackBar({
  href,
  label,
  crumbs,
}: {
  href: string;
  label: string;
  crumbs?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
      <Button
        asChild
        variant="ghost"
        size="sm"
        className="-ml-2 rounded-none px-2 font-serif hover:bg-secondary"
      >
        <Link href={href} className="no-underline">
          <ArrowLeft className="size-4" />
          {label}
        </Link>
      </Button>
      {crumbs ? (
        <p className="font-mono text-[11px] text-muted-foreground">{crumbs}</p>
      ) : null}
    </div>
  );
}
