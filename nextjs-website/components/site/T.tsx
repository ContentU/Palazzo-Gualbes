"use client";

import { useUi } from "./LangProvider";
import type { ui } from "@/lib/i18n";

type Simple = Exclude<keyof (typeof ui)["it"], "form">;

// Testo fisso dell'interfaccia dentro un componente server: <T k="readArticle" />
export default function T({ k }: { k: Simple }) {
  return <>{useUi()[k]}</>;
}
