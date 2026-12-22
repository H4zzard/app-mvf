"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Megaphone, PencilLine, Radio, SendHorizontal, Trash2 } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import {
  canPost,
  checkMessage,
  checkName,
  mergeLatest,
  mergeOlder,
  MESSAGE_MAX,
  NAME_MAX,
  LIVES_TAB,
  pickTab,
  TAG_LABEL,
  visibleChannels,
  type ChannelId,
  type CommunityMe,
  type CommunityTab,
  type CommunityMessage,
} from "@/lib/comunidade/rules";
import { feedAction, hideAction, sendAction, setNameAction } from "@/app/(app)/comunidade/actions";

const POLL_MS = 10_000;

const ERROR_TEXT: Record<string, string> = {
  vazia: "Escreva uma mensagem antes de enviar.",
  longa: `A mensagem pode ter até ${MESSAGE_MAX} caracteres.`,
  limite: "Muitas mensagens em pouco tempo. Espere um minuto e tente de novo.",
  sem_acesso: "Você não tem acesso a esta aba.",
  invalida: "Não foi possível enviar esta mensagem.",
  inativa: "A comunidade ainda está sendo ativada.",
  nao_encontrada: "Esta mensagem já foi removida.",
  falha: "Não conseguimos falar com o servidor. A mensagem não foi enviada; tente de novo.",
};

const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

interface ChannelState {
  messages: CommunityMessage[];
  hasMore: boolean;
  loaded: boolean;
}

/**
 * Tribo REAL: abas “Lives” (D202, montada no servidor e recebida pronta em `lives`) e o aviso da turma (MVF ou SCALE;
 * a equipe vê os dois, D201). O chat geral saiu (D202). Avisos vêm do servidor (`community_feed`) e são atualizados a
 * cada 10 s com a aba aberta e visível. Nada fica no aparelho: o rascunho vive só nesta tela (marcado como não salvo
 * para a atualização do app esperar).
 */
export function CommunityChat({
  me: initialMe,
  initialTab,
  initial,
  lives,
}: {
  me: CommunityMe;
  initialTab: CommunityTab;
  /** Avisos da aba inicial. `null` = não lido agora (a tela busca; nunca mostra “sem avisos” por engano). */
  initial: { messages: CommunityMessage[]; hasMore: boolean } | null;
  lives: ReactNode;
}) {
  const [me, setMe] = useState(initialMe);
  const channels = visibleChannels(me);
  const canal = useSearchParams().get("canal");
  const [active, setActive] = useState<CommunityTab>(initialTab);
  const [lastCanal, setLastCanal] = useState(canal);
  if (canal !== lastCanal) {
    setLastCanal(canal);
    setActive(pickTab(canal, me));
  }
  const [byChannel, setByChannel] = useState<Partial<Record<ChannelId, ChannelState>>>(initial && initialTab !== "lives" ? { [initialTab]: { ...initial, loaded: true } } : {});
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();
  const [askName, setAskName] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const requestId = useRef<string | null>(null);

  const channel = channels.find((c) => c.id === active) ?? null;
  const channelId = channel?.id ?? null;
  const state = channelId ? byChannel[channelId] : undefined;
  const messages = state?.messages ?? [];
  const writable = channel ? canPost(channel, me) : false;

  const refresh = useCallback(async (id: ChannelId) => {
    const r = await feedAction(id, null);
    if (!r.ok) return;
    setByChannel((prev) => {
      const cur = prev[id];
      return { ...prev, [id]: { messages: mergeLatest(cur?.messages ?? [], r.messages), hasMore: cur?.loaded ? cur.hasMore || r.hasMore : r.hasMore, loaded: true } };
    });
  }, []);

  // Primeira visita a uma aba: carrega. Depois, atualiza a cada 10 s enquanto a tela está aberta e visível.
  useEffect(() => {
    if (!channelId) return;
    const first = state?.loaded ? null : window.setTimeout(() => void refresh(channelId), 0);
    const t = window.setInterval(() => {
      if (!document.hidden) void refresh(channelId);
    }, POLL_MS);
    return () => {
      if (first) window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [channelId, state?.loaded, refresh]);

  // Mantém a conversa no fim quando chega mensagem nova (se a pessoa já estava lá embaixo).
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, channelId]);

  function onScroll() {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function loadOlder() {
    const first = messages[0];
    if (!first || !channelId) return;
    stick.current = false;
    const r = await feedAction(channelId, first.id);
    if (!r.ok) return setError(ERROR_TEXT[r.error] ?? ERROR_TEXT.falha);
    setByChannel((prev) => ({ ...prev, [channelId]: { messages: mergeOlder(prev[channelId]?.messages ?? [], r.messages), hasMore: r.hasMore, loaded: true } }));
  }

  function send() {
    setError(null);
    if (!me.name) return setAskName(true);
    const c = checkMessage(text);
    if (!c.ok) {
      setError(c.error === "sensivel" ? `Por segurança, não envie ${c.found?.join(", ")} na comunidade. Apague esse trecho e tente de novo.` : ERROR_TEXT[c.error]);
      return;
    }
    if (!channelId) return;
    requestId.current ??= crypto.randomUUID();
    const target = channelId;
    startSending(async () => {
      const r = await sendAction(target, c.body, requestId.current!);
      if (!r.ok) {
        setError(r.error === "sensivel" ? `Por segurança, não envie ${r.found?.join(", ")} na comunidade.` : (ERROR_TEXT[r.error] ?? ERROR_TEXT.falha));
        return;
      }
      requestId.current = null;
      setText("");
      stick.current = true;
      await refresh(target);
    });
  }

  async function hide(m: CommunityMessage) {
    const question = m.mine ? "Apagar esta mensagem para todas?" : "Ocultar esta mensagem de todas? Fica registrado na auditoria.";
    if (!window.confirm(question)) return;
    const r = await hideAction(m.id);
    if (!r.ok && r.error !== "nao_encontrada") return setError(ERROR_TEXT[r.error] ?? ERROR_TEXT.falha);
    if (!channelId) return;
    setByChannel((prev) => {
      const cur = prev[channelId];
      return cur ? { ...prev, [channelId]: { ...cur, messages: cur.messages.filter((x) => x.id !== m.id) } } : prev;
    });
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Tribo MVF" description="Lives com a equipe e os avisos oficiais da sua turma." />

      <div role="tablist" aria-label="Abas da Tribo" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {[LIVES_TAB, ...channels].map((c) => {
          const Icon = c.id === "lives" ? Radio : Megaphone;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === active}
              onClick={() => {
                setActive(c.id);
                setError(null);
                stick.current = true;
              }}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                c.id === active ? "border-brand bg-brand text-paper" : "border-line bg-card text-fg hover:border-brand/60",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {c.label}
            </button>
          );
        })}
      </div>

      {active === "lives" || !channel ? (
        <section aria-label={LIVES_TAB.label}>{lives}</section>
      ) : (
      <section aria-label={channel.label} className="overflow-hidden rounded-2xl border border-line bg-card shadow-card">
        <p className="border-b border-line px-4 py-2.5 text-sm text-muted">{channel.description}</p>
        <div ref={listRef} onScroll={onScroll} className="h-[58dvh] min-h-72 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4" aria-live="polite" aria-relevant="additions">
          {state?.hasMore ? (
            <div className="mb-2 text-center">
              <button type="button" onClick={loadOlder} className="min-h-10 rounded-full px-4 text-sm font-semibold text-accent hover:underline">
                Ver mensagens anteriores
              </button>
            </div>
          ) : null}
          {!state?.loaded ? (
            <p className="py-10 text-center text-sm text-muted">Carregando mensagens…</p>
          ) : messages.length === 0 ? (
            <div className="grid h-full place-items-center text-center">
              <p className="max-w-xs text-sm text-muted">
                Ainda não há avisos nesta aba. Quando a equipe publicar, eles aparecem aqui.
              </p>
            </div>
          ) : (
            <ol className="space-y-3">
              {messages.map((m) => (
                <li key={m.id} className={cn("group flex gap-2.5", m.mine && "flex-row-reverse")}>
                  <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-bold", m.tag === "equipe" ? "bg-brand text-paper" : "bg-blush text-accent")}>
                    {initials(m.authorName)}
                  </span>
                  <div className={cn("min-w-0 max-w-[85%] rounded-2xl px-3.5 py-2.5 sm:max-w-[75%]", m.mine ? "bg-blush/60" : "bg-surface")}>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-semibold text-fg">{m.mine ? "Você" : m.authorName}</span>
                      {m.tag ? <AuthorTag tag={m.tag} /> : null}
                      <time dateTime={m.createdAt} className="text-subtle">
                        {fmt.format(new Date(m.createdAt))}
                      </time>
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-fg">{m.body}</p>
                    {m.canHide ? (
                      <button
                        type="button"
                        onClick={() => hide(m)}
                        className="mt-1 inline-flex min-h-8 items-center gap-1 text-xs font-medium text-muted hover:text-fg"
                        aria-label={m.mine ? "Apagar minha mensagem" : `Ocultar a mensagem de ${m.authorName}`}
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                        {m.mine ? "Apagar" : "Ocultar"}
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="border-t border-line p-3 sm:p-4">
          {askName || (writable && !me.name) ? (
            <NameForm
              current={me.name}
              onSaved={(name) => {
                setMe((x) => ({ ...x, name }));
                setAskName(false);
              }}
              onCancel={me.name ? () => setAskName(false) : undefined}
            />
          ) : writable ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="space-y-2"
            >
              <label htmlFor="comunidade-msg" className="sr-only">
                Mensagem para {channel.label}
              </label>
              <div className="flex items-end gap-2">
                <textarea
                  id="comunidade-msg"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(min-width: 1024px)").matches) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  rows={2}
                  maxLength={MESSAGE_MAX}
                  placeholder="Escreva o aviso para a turma"
                  data-mvf-unsaved={text.trim() ? "" : undefined}
                  className="min-h-12 min-w-0 flex-1 resize-y rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-sm text-fg placeholder:text-subtle"
                />
                <button type="submit" disabled={sending || !text.trim()} className={buttonClasses("primary", "md", "shrink-0")} aria-label="Enviar mensagem">
                  <SendHorizontal aria-hidden className="size-4" />
                  <span className="hidden sm:inline">{sending ? "Enviando…" : "Enviar"}</span>
                </button>
              </div>
              <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                  Você aparece como <strong className="text-fg">{me.name}</strong>.{" "}
                  <button type="button" onClick={() => setAskName(true)} className="inline-flex min-h-8 items-center gap-1 font-semibold text-accent hover:underline">
                    <PencilLine aria-hidden className="size-3" />
                    Mudar nome
                  </button>
                </span>
                <span className="tabular-nums">
                  {text.length}/{MESSAGE_MAX}
                </span>
              </p>
            </form>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Megaphone aria-hidden className="size-4 shrink-0 text-accent" />
              Só a equipe MVF publica nesta aba. Os avisos da sua turma aparecem aqui.
            </p>
          )}
          {error ? (
            <p role="alert" className="mt-2 text-sm text-warning">
              {error}
            </p>
          ) : null}
        </div>
      </section>
      )}
      <p className="text-xs text-muted">
        Não compartilhe senha, código de acesso, CPF ou dados de cartão. Veja as{" "}
        <a href="/regras-faq?secao=regras" className="font-semibold text-accent hover:underline">
          regras da plataforma
        </a>
        .
      </p>
    </div>
  );
}

function AuthorTag({ tag }: { tag: "equipe" | "scale" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset",
        tag === "scale" ? "bg-brand text-paper ring-brand" : "bg-blush text-accent ring-brand/25",
      )}
    >
      {TAG_LABEL[tag]}
    </span>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "A") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function NameForm({ current, onSaved, onCancel }: { current: string | null; onSaved: (name: string) => void; onCancel?: () => void }) {
  const [value, setValue] = useState(current ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const c = checkName(value);
        if (!c.ok) return setErr(`Use de 2 a ${NAME_MAX} letras, sem e-mail nem link.`);
        start(async () => {
          const r = await setNameAction(c.name);
          if (!r.ok) return setErr(r.error === "invalida" ? `Use de 2 a ${NAME_MAX} letras, sem e-mail nem link.` : "Não conseguimos salvar agora. Tente de novo.");
          onSaved(r.name);
        });
      }}
      className="space-y-2"
    >
      <label htmlFor="comunidade-nome" className="block text-sm font-semibold text-fg">
        Como você quer aparecer na comunidade?
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="comunidade-nome"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={NAME_MAX}
          autoComplete="given-name"
          placeholder="Seu nome ou apelido"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-canvas px-3 text-sm text-fg"
        />
        <button type="submit" disabled={pending} className={buttonClasses("primary", "md")}>
          {pending ? "Salvando…" : "Salvar nome"}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className={buttonClasses("ghost", "md")}>
            Cancelar
          </button>
        ) : null}
      </div>
      <p className="text-xs text-muted">Esse nome aparece ao lado das suas mensagens para as alunas e a equipe.</p>
      {err ? (
        <p role="alert" className="text-sm text-warning">
          {err}
        </p>
      ) : null}
    </form>
  );
}
