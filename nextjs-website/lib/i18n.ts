// Lingue del sito: italiano senza prefisso (/camere), inglese sotto /en (/en/camere). Gli slug sono gli stessi.
export const LANGS = ["it", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "it";

export const isLang = (v: unknown): v is Lang => typeof v === "string" && (LANGS as readonly string[]).includes(v);

/** percorso interno nella lingua scelta: ("/camere", "en") → "/en/camere"; ("/", "en") → "/en" */
export function localizePath(path: string, lang: Lang): string {
  if (lang === DEFAULT_LANG) return path;
  if (path === "/en" || path.startsWith("/en/") || path.startsWith("/en?") || path.startsWith("/en#")) return path;
  if (path === "/") return "/en";
  return `/en${path}`;
}

/** link di un contenuto: interni → prefisso /en; booking Beddy → lang=en; tutto il resto (mailto:, https:, #…) invariato */
export function localizeHref(href: string, lang: Lang): string {
  if (lang === DEFAULT_LANG) return href;
  if (href.startsWith("/")) return localizePath(href, lang);
  if (/^https:\/\/[^/]*beddy\.io\//.test(href)) return href.replace(/([?&])lang=it\b/, "$1lang=en");
  return href;
}

/** da un percorso pubblico (/en/camere o /camere) al percorso italiano di riferimento (/camere) */
export function stripLang(pathname: string): string {
  if (pathname === "/en" || pathname === "/it") return "/";
  if (pathname.startsWith("/en/") || pathname.startsWith("/it/")) return pathname.slice(3);
  return pathname;
}

export const OG_LOCALE: Record<Lang, string> = { it: "it_IT", en: "en_GB" };
export const IN_LANGUAGE: Record<Lang, string> = { it: "it-IT", en: "en-GB" };
export const DATE_LOCALE: Record<Lang, string> = { it: "it-IT", en: "en-GB" };

// Testi fissi dell'interfaccia (quelli che non vengono da Sanity). Le versioni inglesi seguono la sezione 13 della traduzione V1.
type Ui = {
  openMenu: string; closeMenu: string; mainMenu: string; homeAria: string; book: string;
  address: string; phone: string; email: string; contacts: string; follow: string;
  readArticle: string; discoverMore: string; journal: string; keepReading: string; allJournal: string;
  minRead: string; share: string; copyLink: string; filterByCategory: string; all: string; articles: string; article: string;
  prevPhoto: string; nextPhoto: string; checkAvailability: string; bookDialog: string; closeBooking: string; bookingFrame: string;
  scrollNext: string; scrollDown: string; map: string; mapAlt: string;
  mapShow: string; mapNotice: string; mapOpen: string;
  language: string; langItalian: string; langEnglish: string;
  hotelDescription: string;
  notFound: { title: string; text: string; home: string; contacts: string };
  form: {
    reply: string; fixFields: string; thanksTitle: string; thanksText: string; name: string; email: string; phone: string;
    apartment: string; noPreference: string; arrival: string; departure: string; guests: string; reason: string;
    reasons: [string, string, string, string]; message: string; messagePlaceholder: string;
    consentBefore: string; consentLink: string; consentAfter: string; submit: string; sending: string; sendError: string;
    /** esito incerto (timeout o rete interrotta): la richiesta potrebbe essere arrivata, non va reinviata */
    sendUncertain: string;
  };
};

export const ui: Record<Lang, Ui> = {
  it: {
    openMenu: "Apri il menu", closeMenu: "Chiudi il menu", mainMenu: "Menu principale", homeAria: "Palazzo Gualbes, torna all'inizio", book: "Prenota",
    address: "Indirizzo", phone: "Telefono", email: "Email", contacts: "Contatti", follow: "Seguici",
    readArticle: "Leggi l'articolo", discoverMore: "Scopri di più", journal: "Journal", keepReading: "Continua a leggere", allJournal: "Tutto il Journal",
    minRead: "min di lettura", share: "Condividi", copyLink: "Copia link", filterByCategory: "Filtra per categoria", all: "Tutti", articles: "Articoli", article: "Articolo",
    prevPhoto: "Foto precedente", nextPhoto: "Foto successiva", checkAvailability: "Verifica disponibilità", bookDialog: "Prenota il tuo soggiorno",
    closeBooking: "Chiudi la prenotazione", bookingFrame: "Booking engine Palazzo Gualbes",
    scrollNext: "Scorri alla sezione successiva", scrollDown: "Scroll Down", map: "Mappa",
    mapAlt: "Mappa illustrata del centro storico di Palermo con la posizione di Palazzo Gualbes",
    mapShow: "Mostra la mappa", mapNotice: "La mappa è fornita da Google: caricandola accetti i cookie di Google Maps.", mapOpen: "Apri in Google Maps",
    language: "Lingua", langItalian: "Italiano", langEnglish: "English",
    hotelDescription: "Appartamenti di design in un palazzo storico nel centro di Palermo.",
    notFound: { title: "Pagina non trovata", text: "L'indirizzo che hai aperto non esiste o è stato spostato. Torna alla home o contattaci: ti aiutiamo volentieri.", home: "Torna alla home", contacts: "Contattaci" },
    form: {
      reply: "Ti rispondiamo entro 24 ore.", fixFields: "Completa i campi obbligatori e accetta l'informativa.",
      thanksTitle: "Grazie, abbiamo ricevuto la tua richiesta.", thanksText: "Ti scriveremo entro un giorno all'indirizzo che ci hai indicato.",
      name: "Nome e cognome", email: "Email", phone: "Telefono (facoltativo)", apartment: "Appartamento", noPreference: "Nessuna preferenza",
      arrival: "Arrivo", departure: "Partenza", guests: "Ospiti", reason: "Motivo del viaggio",
      reasons: ["Vacanza", "Lavoro", "Occasione speciale", "Soggiorno lungo"],
      message: "Messaggio", messagePlaceholder: "Raccontaci il tuo viaggio: orari di arrivo, richieste, esigenze particolari.",
      consentBefore: "Ho letto l'", consentLink: "informativa sulla privacy", consentAfter: " e acconsento al trattamento dei dati per ricevere una risposta.",
      submit: "Invia richiesta", sending: "Invio in corso…",
      sendError: "Non siamo riusciti a inviare la richiesta. Riprova tra poco o scrivici a info@palazzogualbes.it.",
      sendUncertain: "Non riusciamo a confermare l'invio: la richiesta potrebbe esserci arrivata comunque. Per evitare doppioni non inviarla di nuovo; scrivici a info@palazzogualbes.it.",
    },
  },
  en: {
    openMenu: "Open the menu", closeMenu: "Close the menu", mainMenu: "Main menu", homeAria: "Palazzo Gualbes, back to the top", book: "Book now",
    address: "Address", phone: "Phone", email: "Email", contacts: "Contact", follow: "Follow us",
    readArticle: "Read the article", discoverMore: "Discover more", journal: "Journal", keepReading: "Keep reading", allJournal: "All Journal articles",
    minRead: "min read", share: "Share", copyLink: "Copy link", filterByCategory: "Filter by category", all: "All", articles: "Articles", article: "Article",
    prevPhoto: "Previous photo", nextPhoto: "Next photo", checkAvailability: "Check availability", bookDialog: "Book your stay",
    closeBooking: "Close booking", bookingFrame: "Palazzo Gualbes booking engine",
    scrollNext: "Scroll to the next section", scrollDown: "Scroll Down", map: "Map",
    mapAlt: "Illustrated map of Palermo's historic centre showing the location of Palazzo Gualbes",
    mapShow: "Show the map", mapNotice: "The map is provided by Google: loading it means accepting Google Maps cookies.", mapOpen: "Open in Google Maps",
    language: "Language", langItalian: "Italiano", langEnglish: "English",
    hotelDescription: "Design-led apartments in a historic palazzo in the centre of Palermo.",
    notFound: { title: "Page not found", text: "The address you opened does not exist or has moved. Go back to the home page or contact us: we are happy to help.", home: "Back to home", contacts: "Contact us" },
    form: {
      reply: "We reply within 24 hours.", fixFields: "Please complete the required fields and accept the privacy notice.",
      thanksTitle: "Thank you, we have received your enquiry.", thanksText: "We will write back within a day to the address you gave us.",
      name: "Full name", email: "Email", phone: "Phone (optional)", apartment: "Apartment", noPreference: "No preference",
      arrival: "Arrival date", departure: "Departure date", guests: "Number of guests", reason: "Reason for travel",
      reasons: ["Holiday", "Work", "Special occasion", "Long stay"],
      message: "Message", messagePlaceholder: "Tell us about your trip: arrival times, requests, special requirements.",
      // TODO(legale): testo del consenso da far approvare (la traduzione V1 lo segnala come "requires separate approval")
      consentBefore: "I have read the ", consentLink: "privacy notice", consentAfter: " and consent to my data being processed so that you can reply.",
      submit: "Send enquiry", sending: "Sending…",
      sendError: "We couldn't send your enquiry. Please try again shortly or email us at info@palazzogualbes.it.",
      sendUncertain: "We couldn't confirm that your enquiry was sent, but it may have reached us. To avoid duplicates please don't send it again; email us at info@palazzogualbes.it.",
    },
  },
};

// Scritte decorative nel collage della sezione principale (MainText): prima riga maiuscola, seconda in corsivo minuscolo.
// Proposta 11/12, testi da confermare; se il cliente vuole modificarli da solo si possono spostare in Sanity.
export type AccentPage = "home" | "palazzo" | "servizi" | "experience" | "storia";
export const accents: Record<Lang, Record<AccentPage, [string, string]>> = {
  it: {
    home: ["Design", "apartments"],
    palazzo: ["Palazzo", "storico"],
    servizi: ["Come", "a casa"],
    experience: ["Vivi", "Palermo"],
    storia: ["Dal", "Trecento"],
  },
  en: {
    home: ["Design", "apartments"],
    palazzo: ["Historic", "palazzo"],
    servizi: ["Feel", "at home"],
    experience: ["Live", "Palermo"],
    storia: ["Since the", "1300s"],
  },
};
