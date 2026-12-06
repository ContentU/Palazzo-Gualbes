import { NextResponse, type NextRequest } from "next/server";

// Lingue: l'italiano resta sotto gli URL senza prefisso (/camere), l'inglese sotto /en (/en/camere).
// Le pagine vivono in app/[lang]; qui l'italiano viene riscritto internamente a /it/... (l'URL nel browser non cambia).
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // /en/... : già nella lingua giusta
  if (pathname === "/en" || pathname.startsWith("/en/")) return NextResponse.next();

  // /it/... non è un URL pubblico: porta alla versione senza prefisso, per non avere due indirizzi per la stessa pagina
  if (pathname === "/it" || pathname.startsWith("/it/")) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  const url = req.nextUrl.clone();
  url.pathname = `/it${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

// fuori dal proxy: Studio, API, file di Next e qualsiasi file con estensione (robots.txt, sitemap.xml, immagini, favicon)
export const config = { matcher: ["/((?!api|studio|_next|.*\\..*).*)"] };
