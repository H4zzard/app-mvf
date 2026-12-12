"use client";

import Link from "next/link";
import { DaniIcon } from "@/components/dani/icon";
import { DANI_PRIVACY_TEXT } from "@/config/jornada-dani";

/**
 * Ciência do aviso de uso de dados da jornada (D190), ANTES da primeira pergunta (spec §2 “Aceite de uso
 * de dados (LGPD) antes de entrar”). A Dani não desenhou esta tela: usa só as classes do protótipo (quiz,
 * qtop, eyebrow, tip, btn). O aceite é ciência; nada é coletado antes dele.
 */
export function AvisoScreen({ pending, busy, savedLabel, onAccept }: { pending: boolean; busy: boolean; savedLabel: string; onAccept: () => void }) {
  return (
    <div className="quiz">
      <div className="qtop">
        <span className="eyebrow">Aviso de uso de dados</span>
        <span className="small muted">{savedLabel}</span>
      </div>
      <div className="qbody">
        <h1>{DANI_PRIVACY_TEXT.title}</h1>
        {pending ? (
          <p className="tip" role="note">
            {DANI_PRIVACY_TEXT.pending}
          </p>
        ) : null}
        <ul className="list2" style={{ display: "grid", gap: 12, marginTop: 16 }}>
          {DANI_PRIVACY_TEXT.items.map((i) => (
            <li key={i.t}>
              <b>{i.t}</b> <span className="muted">{i.d}</span>
            </li>
          ))}
        </ul>
        <p className="small muted" style={{ marginTop: 16 }}>
          <Link href="/privacidade" className="lnk">
            Ler a política de privacidade completa
          </Link>
        </p>
      </div>
      <div className="qfoot">
        <button className="btn" type="button" onClick={onAccept} disabled={busy}>
          {busy ? "Registrando…" : DANI_PRIVACY_TEXT.confirm} <DaniIcon name="chev" size={18} />
        </button>
      </div>
    </div>
  );
}
