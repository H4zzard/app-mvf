"use client";

import { useEffect, useState } from "react";
import { DaniIcon } from "@/components/dani/icon";
import { GEN, genFrame, type GenStatus } from "@/lib/jornada-dani/geracao";

/**
 * “Montando seu plano personalizado…” (spec §4; `renderGen`). Sem menu e sem voltar. A barra anda a
 * cada 100 ms, um check a cada 1,5 s; só chega a 100% quando o servidor confirmou a geração
 * (`status = pronto`). Sem confirmação: para em 95%. Erro: “Tentar de novo” (respostas intactas).
 */
export function GenScreen({ status, nome, onRetry, onDone }: { status: GenStatus; nome: string; onRetry: () => void; onDone: () => void }) {
  const [ms, setMs] = useState(0);
  const f = genFrame(ms, status);

  // Cada tentativa remonta a tela (`key` no pai): recomeça do 0%.
  useEffect(() => {
    if (f.end || status === "erro") return;
    const t = setInterval(() => setMs((x) => x + GEN.tickMs), GEN.tickMs);
    return () => clearInterval(t);
  }, [f.end, status]);

  const r = GEN.ringRadius;
  const c = 2 * Math.PI * r;
  return (
    <div className="gen">
      <div className={f.end ? "orb end" : "orb"}>
        <svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true">
          <circle cx="88" cy="88" r={r} fill="none" stroke="var(--surface2)" strokeWidth="10" />
          <circle
            cx="88"
            cy="88"
            r={r}
            fill="none"
            stroke="var(--brand)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - f.pct / 100)}
            transform="rotate(-90 88 88)"
          />
        </svg>
        <svg className="spin" width="176" height="176" viewBox="0 0 176 176" aria-hidden="true">
          <circle cx="88" cy="88" r="86" fill="none" stroke="var(--accent-text)" strokeWidth="3" strokeLinecap="round" strokeDasharray="26 514" />
        </svg>
        <div className="pct">{f.pct}%</div>
      </div>
      <div aria-live="polite">
        <h1>{f.end ? GEN.doneTitle(nome) : GEN.title}</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          {f.end ? GEN.doneSub : GEN.sub}
        </p>
      </div>
      <div className="gsteps">
        {GEN.steps.map((n, i) => (
          <div key={n} className={i < f.checks ? "gs on" : "gs"}>
            <span className="dot">
              <DaniIcon name="check" size={16} />
            </span>
            <span>
              <b>{n}</b>
            </span>
          </div>
        ))}
      </div>
      <div style={{ width: "100%" }}>
        {f.end ? (
          <button type="button" className="btn" onClick={onDone}>
            {GEN.button}
          </button>
        ) : status === "erro" ? (
          <button type="button" className="btn" onClick={onRetry}>
            {GEN.retry}
          </button>
        ) : null}
      </div>
    </div>
  );
}
