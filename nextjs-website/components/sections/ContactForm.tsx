"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import Text from "@/components/ui/Text";
import { fieldCls, labelCls, inputCls } from "@/components/ui/fields";
import { useLang, useUi } from "@/components/site/LangProvider";
import type { ContactPage } from "@/content/types";

const sel = `${inputCls} select-arrow pr-5`;
// campo segnalato dal server (/api/contact) → id dell'input da evidenziare
const FIELD_ID: Record<string, string> = {
  nome: "f-nome", email: "f-mail", tel: "f-tel", apt: "f-apt", arrivo: "f-in", partenza: "f-out", ospiti: "f-osp", motivo: "f-mot", msg: "f-msg", privacy: "f-priv",
};

// Contatti: info + form. Invia a /api/contact (SMTP Aruba); la conferma compare solo se il server ha davvero inviato l'email.
// apartments: titoli delle suite pubblicate (da Sanity), per la tendina "Appartamento"
export default function ContactForm({ info, formTitle, formText, apartments }: Pick<ContactPage, "info" | "formTitle" | "formText"> & { apartments: string[] }) {
  const f = useUi().form;
  const lang = useLang();
  const startedAt = useRef(0);
  useEffect(() => { startedAt.current = Date.now(); }, []);
  const form = useRef<HTMLFormElement>(null);
  const [bad, setBad] = useState<string[]>([]);
  const [noteKey, setNoteKey] = useState<"reply" | "fixFields" | "sendError" | "sendUncertain">("reply");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const invalid = [...form.current!.querySelectorAll<HTMLInputElement>("[required]")].filter((i) => !i.checkValidity());
    setBad(invalid.map((i) => i.id));
    if (invalid.length) {
      setNoteKey("fixFields");
      invalid[0].focus();
      return;
    }
    const v = Object.fromEntries(new FormData(form.current!)) as Record<string, string>;
    setSending(true);
    let res: Response;
    try {
      res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...v, lang, ospiti: Number(v.ospiti), privacy: true, t: Date.now() - startedAt.current }),
      });
    } catch {
      // rete interrotta durante la richiesta: il server potrebbe averla ricevuta → esito incerto, non "riprova"
      setNoteKey("sendUncertain");
      setSending(false);
      return;
    }
    try {
      // conferma solo con 200 e { ok: true }: il server risponde così solo dopo che l'SMTP ha accettato il destinatario
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; fields?: unknown } | null;
      if (res.ok && data?.ok === true) {
        setSent(true);
        return;
      }
      const fields = res.status === 400 && Array.isArray(data?.fields) ? data.fields.map((k) => FIELD_ID[String(k)]).filter(Boolean) : [];
      if (fields.length) {
        setBad(fields);
        setNoteKey("fixFields");
        form.current?.querySelector<HTMLElement>(`#${fields[0]}`)?.focus();
        return;
      }
      // 504 (timeout SMTP del server o del gateway): l'email potrebbe essere partita → non invitare a reinviare
      if (res.status === 504 || data?.error === "send_uncertain") {
        setNoteKey("sendUncertain");
        return;
      }
      throw new Error(String(res.status));
    } catch {
      setNoteKey("sendError");
    } finally {
      setSending(false);
    }
  };
  const cls = (id: string, base = inputCls) => `${base} ${bad.includes(id) ? "border-b-red" : ""}`;

  return (
    <section id="richiesta" className="grid grid-cols-24 gap-x-grid gap-y-10 px-gutter pt-[clamp(50px,6vw,100px)] pb-[clamp(80px,8vw,130px)]">
      <div className="col-span-full lg:col-[1/9] grid gap-[clamp(26px,3vw,40px)] content-start">
        {info.map((b) => (
          <div key={b.title} data-fade>
            <h3 className="font-display font-semibold text-micro tracking-caps uppercase text-red mb-2">{b.title}</h3>
            <p className="text-small leading-[1.4]">
              {b.href ? (
                <a href={b.href} className="bg-underline">{b.lines[0]}</a>
              ) : (
                b.lines.map((l, i) => <span key={i}>{i > 0 && <br />}{l}</span>)
              )}
            </p>
          </div>
        ))}
      </div>
      <div className="col-span-full lg:col-[11/-1]">
        <h2 data-words className="font-display font-semibold text-h5 leading-none tracking-tight text-balance text-red mb-[clamp(26px,3vw,44px)]">{formTitle}</h2>
        <Text data-fade className="-mt-[clamp(10px,1.4vw,22px)] mb-[clamp(26px,3vw,44px)] max-w-[34em]" text={formText} />
        <form ref={form} noValidate onSubmit={submit} className="grid grid-cols-1 lg:grid-cols-2 gap-x-[clamp(18px,2.4vw,36px)] gap-y-[clamp(22px,2.4vw,32px)]">
          {sent ? (
            <div role="status" className="col-span-full bg-ivory p-[clamp(28px,3vw,44px)]">
              <h3 className="font-display font-semibold text-h6 leading-none tracking-tight text-balance text-red mb-2.5">{f.thanksTitle}</h3>
              <p>{f.thanksText}</p>
            </div>
          ) : (
            <>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-nome">{f.name}</label><input className={cls("f-nome")} id="f-nome" name="nome" required maxLength={100} autoComplete="name" /></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-mail">{f.email}</label><input className={cls("f-mail")} id="f-mail" name="email" type="email" required maxLength={200} autoComplete="email" /></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-tel">{f.phone}</label><input className={cls("f-tel")} id="f-tel" name="tel" type="tel" maxLength={40} autoComplete="tel" /></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-apt">{f.apartment}</label>
                <select className={sel} id="f-apt" name="apt"><option>{f.noPreference}</option>{apartments.map((a) => <option key={a}>{a}</option>)}</select></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-in">{f.arrival}</label><input className={cls("f-in")} id="f-in" name="arrivo" type="date" /></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-out">{f.departure}</label><input className={cls("f-out")} id="f-out" name="partenza" type="date" /></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-osp">{f.guests}</label>
                <select className={sel} id="f-osp" name="ospiti" defaultValue="2">{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></div>
              <div className={fieldCls}><label className={labelCls} htmlFor="f-mot">{f.reason}</label>
                <select className={sel} id="f-mot" name="motivo">{f.reasons.map((r) => <option key={r}>{r}</option>)}</select></div>
              <div className={`${fieldCls} col-span-full`}><label className={labelCls} htmlFor="f-msg">{f.message}</label>
                <textarea className={cls("f-msg", `${inputCls} resize-y min-h-30`)} id="f-msg" name="msg" rows={4} maxLength={4000} placeholder={f.messagePlaceholder} /></div>
              {/* campo trappola antispam: invisibile e fuori dalla tastiera, i bot lo compilano */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
              </div>
              <label className="col-span-full flex gap-3 items-start text-caption leading-[1.4] cursor-pointer">
                <input
                  type="checkbox"
                  required
                  id="f-priv"
                  className="appearance-none flex-[0_0_18px] size-4.5 mt-px border border-ink rounded-none grid place-items-center cursor-pointer checked:bg-olive checked:border-olive checked:after:content-[''] checked:after:w-2 checked:after:h-1 checked:after:border-ivory checked:after:border-l-[1.6px] checked:after:border-b-[1.6px] checked:after:-translate-y-px checked:after:-rotate-45"
                />{" "}
                <span>{f.consentBefore}<a href="#top" className="underline">{f.consentLink}</a>{f.consentAfter}</span>
              </label>
              <div className="col-span-full flex justify-between items-center gap-5 flex-wrap">
                <span role={noteKey === "sendError" || noteKey === "sendUncertain" ? "alert" : undefined} className={`text-caption ${noteKey === "sendError" || noteKey === "sendUncertain" ? "text-red" : "text-ink/70"}`}>{f[noteKey]}</span>
                <Button type="submit" disabled={sending} aria-busy={sending}>{sending ? f.sending : f.submit}</Button>
              </div>
            </>
          )}
        </form>
      </div>
    </section>
  );
}
