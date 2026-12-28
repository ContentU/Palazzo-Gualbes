// Guida ospite (/benvenuto/<codice>): pagina riservata a chi ha prenotato, raggiungibile solo da link o QR.
// BOZZA 28/12: testi in codice per la revisione; dopo l'approvazione passano in Sanity (singleton "guestGuide").
// I dati che esistono già (indirizzo, telefono, email, social, appartamenti, CIN, dotazioni, articoli del Journal)
// arrivano da Sanity, così la guida resta allineata al sito. Le voci con todo: true vanno confermate dal cliente
// e in pagina mostrano l'etichetta "Da confermare".
import type { Lang } from "@/lib/i18n";

export type GuideItem = { title: string; text: string; todo?: boolean };
export type GuideSection = { id: string; nav: string; num: string; title: string; lead?: string; items?: GuideItem[] };

export type GuestGuide = {
  seoTitle: string;
  eyebrow: string;
  title: string;
  welcome: string;
  actions: { whatsapp: string; call: string; map: string; email: string };
  todoLabel: string;
  arrival: GuideSection;
  directions: GuideSection;
  apartment: GuideSection & { wifi: GuideItem; cinLabel: string };
  services: GuideSection;
  rules: GuideSection;
  city: GuideSection & { more: string };
  useful: GuideSection;
  goodbye: { title: string; text: string; review: string; reviewTodo: string; instagram: string };
  langSwitch: string;
};

const it: GuestGuide = {
  seoTitle: "Guida ospite",
  eyebrow: "Guida ospite",
  title: "Benvenuti a Palazzo Gualbes",
  welcome:
    "Siamo felici di accoglierti nel centro storico di Palermo. Qui trovi tutto quello che serve per il tuo soggiorno: orari, indicazioni, il tuo appartamento e qualche consiglio per vivere la città. Per qualsiasi necessità scrivici su WhatsApp: questa chat resta il tuo filo diretto con noi.",
  actions: { whatsapp: "WhatsApp", call: "Chiama", map: "Mappa", email: "Email" },
  todoLabel: "Da confermare",
  arrival: {
    id: "arrivo",
    nav: "Arrivo e partenza",
    num: "01",
    title: "Arrivo e partenza",
    items: [
      { title: "Check-in", text: "Dalle 14:00." },
      { title: "Check-out", text: "Entro le 11:00." },
      { title: "Assistenza agli ospiti", text: "Tutti i giorni dalle 07:00 alle 22:00, su WhatsApp o al telefono." },
      {
        title: "Come si entra",
        text: "Modalità di accoglienza (di persona o self check-in) e orario da comunicarci prima dell'arrivo. Le istruzioni e gli eventuali codici di accesso li inviamo in privato, non sono pubblicati in questa pagina.",
        todo: true,
      },
      { title: "Deposito bagagli", text: "Disponibile prima del check-in e dopo il check-out: chiedici l'orario." },
      { title: "Accessibilità", text: "L'edificio non dispone di ascensore e presenta rampe di scale. Gli appartamenti non sono accessibili a persone con mobilità ridotta." },
    ],
  },
  directions: {
    id: "arrivare",
    nav: "Come arrivare",
    num: "02",
    title: "Come arrivare",
    lead: "Palazzo Gualbes si trova in Via del Celso, nel centro storico di Palermo, vicino ai principali monumenti e a Via Maqueda.",
    items: [
      { title: "Dall'aeroporto", text: "Su richiesta organizziamo il transfer da e per l'aeroporto. Scrivici qualche giorno prima con l'orario del volo." },
      { title: "Dalla stazione", text: "Possiamo aiutarti a organizzare il trasferimento dalla stazione centrale fino al Palazzo." },
      {
        title: "In auto",
        text: "Il centro storico è in ZTL e l'accesso in auto può essere difficoltoso. Palazzo Gualbes dispone di un parcheggio convenzionato: chiedici indirizzo e modalità prima di metterti in viaggio.",
      },
    ],
  },
  apartment: {
    id: "appartamento",
    nav: "Il tuo appartamento",
    num: "03",
    title: "Il tuo appartamento",
    lead: "Le dotazioni di ogni appartamento. Se qualcosa non funziona o ti manca qualcosa, scrivici.",
    wifi: {
      title: "Wi-Fi",
      text: "Nome della rete e password li trovi in appartamento e nel messaggio di conferma.",
      todo: true,
    },
    cinLabel: "CIN",
  },
  services: {
    id: "servizi",
    nav: "Servizi",
    num: "04",
    title: "Servizi su richiesta",
    lead: "L'indipendenza di un appartamento, con un punto di riferimento sempre a disposizione.",
    items: [
      { title: "Transfer", text: "Da e per l'aeroporto o la stazione, da prenotare in anticipo." },
      { title: "Parcheggio convenzionato", text: "Per chi arriva in auto, secondo disponibilità." },
      { title: "Pulizia e cambio biancheria", text: "Il servizio di pulizia è incluso; il cambio biancheria extra è disponibile su richiesta." },
      { title: "Esperienze in città", text: "Visite guidate, degustazioni in bottega, boat tour privati: chiedici un consiglio e ti mettiamo in contatto con i partner giusti." },
    ],
  },
  rules: {
    id: "regole",
    nav: "Regole della casa",
    num: "05",
    title: "Regole della casa",
    lead: "Poche attenzioni per un soggiorno piacevole per tutti gli ospiti del Palazzo.",
    items: [
      { title: "Silenzio", text: "Ti chiediamo di rispettare il riposo degli altri ospiti dalle 22:00 alle 08:00.", todo: true },
      { title: "Fumo", text: "È vietato fumare all'interno degli appartamenti.", todo: true },
      { title: "Animali", text: "Regole per gli animali domestici.", todo: true },
      { title: "Raccolta differenziata", text: "Come e dove conferire i rifiuti.", todo: true },
      { title: "Alla partenza", text: "Lascia le chiavi in appartamento, chiudi le finestre e spegni la climatizzazione.", todo: true },
    ],
  },
  city: {
    id: "palermo",
    nav: "Palermo",
    num: "06",
    title: "Palermo intorno a te",
    lead: "Uscendo dal Palazzo sei già nel centro storico: Via Maqueda, i mercati, i monumenti. Qualche idea dal nostro Journal.",
    more: "Tutti gli articoli del Journal",
  },
  useful: {
    id: "numeri",
    nav: "Numeri utili",
    num: "07",
    title: "Numeri utili",
    items: [
      { title: "Emergenze", text: "112 — numero unico europeo per le emergenze." },
      { title: "Pronto soccorso più vicino", text: "Nome e indirizzo dell'ospedale di riferimento.", todo: true },
      { title: "Farmacia", text: "Farmacia più vicina e farmacia di turno.", todo: true },
      { title: "Taxi", text: "Numero del radiotaxi consigliato.", todo: true },
    ],
  },
  goodbye: {
    title: "Grazie per aver scelto Palazzo Gualbes",
    text: "Speriamo di averti fatto sentire a casa. Se il soggiorno ti è piaciuto, una recensione ci aiuta molto. E se vuoi restare in contatto, seguici su Instagram.",
    review: "Lascia una recensione",
    reviewTodo: "Link alla recensione (Google o portale di prenotazione) da confermare",
    instagram: "Seguici su Instagram",
  },
  langSwitch: "English",
};

const en: GuestGuide = {
  seoTitle: "Guest guide",
  eyebrow: "Guest guide",
  title: "Welcome to Palazzo Gualbes",
  welcome:
    "We are delighted to welcome you to the historic centre of Palermo. Here you will find everything you need for your stay: times, directions, your apartment and a few tips for enjoying the city. Whatever you need, message us on WhatsApp: this chat is your direct line to us.",
  actions: { whatsapp: "WhatsApp", call: "Call", map: "Map", email: "Email" },
  todoLabel: "To be confirmed",
  arrival: {
    id: "arrival",
    nav: "Arrival and departure",
    num: "01",
    title: "Arrival and departure",
    items: [
      { title: "Check-in", text: "From 2:00 pm." },
      { title: "Check-out", text: "By 11:00 am." },
      { title: "Guest assistance", text: "Every day from 7:00 am to 10:00 pm, on WhatsApp or by phone." },
      {
        title: "Getting in",
        text: "Let us know your arrival time in advance. We send entry instructions and any access codes privately: they are not published on this page.",
        todo: true,
      },
      { title: "Luggage storage", text: "Available before check-in and after check-out: ask us for times." },
      { title: "Accessibility", text: "The building has no lift and includes flights of stairs. The apartments are not accessible to guests with reduced mobility." },
    ],
  },
  directions: {
    id: "directions",
    nav: "Getting here",
    num: "02",
    title: "Getting here",
    lead: "Palazzo Gualbes is on Via del Celso, in the historic centre of Palermo, close to the main monuments and Via Maqueda.",
    items: [
      { title: "From the airport", text: "We can arrange a transfer to and from the airport on request. Message us a few days ahead with your flight time." },
      { title: "From the station", text: "We can help you arrange a transfer from the central station to the Palazzo." },
      {
        title: "By car",
        text: "The historic centre is a limited traffic zone (ZTL) and driving in can be difficult. Palazzo Gualbes has an affiliated car park: ask us for the address and details before you set off.",
      },
    ],
  },
  apartment: {
    id: "apartment",
    nav: "Your apartment",
    num: "03",
    title: "Your apartment",
    lead: "What each apartment provides. If anything is not working or missing, message us.",
    wifi: { title: "Wi-Fi", text: "You will find the network name and password in the apartment and in your confirmation message.", todo: true },
    cinLabel: "CIN",
  },
  services: {
    id: "services",
    nav: "Services",
    num: "04",
    title: "Services on request",
    lead: "The independence of an apartment, with someone always on hand.",
    items: [
      { title: "Transfers", text: "To and from the airport or the station, booked in advance." },
      { title: "Affiliated parking", text: "For guests arriving by car, subject to availability." },
      { title: "Cleaning and linen change", text: "Cleaning is included; an extra linen change is available on request." },
      { title: "City experiences", text: "Guided tours, tastings in local shops, private boat tours: ask us for advice and we will put you in touch with the right partners." },
    ],
  },
  rules: {
    id: "house-rules",
    nav: "House rules",
    num: "05",
    title: "House rules",
    lead: "A few small courtesies so every guest in the Palazzo enjoys their stay.",
    items: [
      { title: "Quiet hours", text: "Please respect other guests' rest from 10:00 pm to 8:00 am.", todo: true },
      { title: "Smoking", text: "Smoking is not allowed inside the apartments.", todo: true },
      { title: "Pets", text: "Rules for pets.", todo: true },
      { title: "Recycling", text: "How and where to dispose of waste.", todo: true },
      { title: "When you leave", text: "Leave the keys in the apartment, close the windows and switch off the air conditioning.", todo: true },
    ],
  },
  city: {
    id: "palermo",
    nav: "Palermo",
    num: "06",
    title: "Palermo around you",
    lead: "Step out of the Palazzo and you are already in the historic centre: Via Maqueda, the markets, the monuments. A few ideas from our Journal.",
    more: "All Journal articles",
  },
  useful: {
    id: "useful-numbers",
    nav: "Useful numbers",
    num: "07",
    title: "Useful numbers",
    items: [
      { title: "Emergencies", text: "112 — European emergency number." },
      { title: "Nearest A&E", text: "Name and address of the nearest hospital.", todo: true },
      { title: "Pharmacy", text: "Nearest pharmacy and on-duty pharmacy.", todo: true },
      { title: "Taxi", text: "Recommended radio taxi number.", todo: true },
    ],
  },
  goodbye: {
    title: "Thank you for choosing Palazzo Gualbes",
    text: "We hope you felt at home. If you enjoyed your stay, a review means a lot to us. And to stay in touch, follow us on Instagram.",
    review: "Leave a review",
    reviewTodo: "Review link (Google or booking portal) to be confirmed",
    instagram: "Follow us on Instagram",
  },
  langSwitch: "Italiano",
};

export const guestGuide: Record<Lang, GuestGuide> = { it, en };
