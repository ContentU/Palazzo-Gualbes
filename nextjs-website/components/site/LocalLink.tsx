"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { localizeHref } from "@/lib/i18n";
import { useLang } from "./LangProvider";

// next/link che porta i link interni nella lingua della pagina (/camere → /en/camere sulle pagine inglesi)
export default function LocalLink({ href, ...props }: ComponentProps<typeof Link>) {
  const lang = useLang();
  return <Link href={typeof href === "string" ? localizeHref(href, lang) : href} {...props} />;
}
