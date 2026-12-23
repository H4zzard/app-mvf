/**
 * Notificações push no NAVEGADOR (D206): detectar suporte, pedir permissão, inscrever e desinscrever ESTE aparelho.
 * Só APIs do navegador; nada de rede além do serviço de push do próprio navegador. A inscrição vai ao servidor pela
 * Server Action (que reconfere a sessão). Nada fica guardado pelo app no aparelho.
 */
import { platformFrom, pushSupport, type PushPlatform, type PushSupport } from "@/lib/notificacoes/rules";

export function deviceInfo(): { support: PushSupport; platform: PushPlatform; permission: NotificationPermission | "indisponivel" } {
  if (typeof window === "undefined") return { support: "sem_suporte", platform: "outro", permission: "indisponivel" };
  const platform = platformFrom(navigator.userAgent, navigator.maxTouchPoints ?? 0);
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  const support = pushSupport({
    serviceWorker: "serviceWorker" in navigator,
    pushManager: "PushManager" in window,
    notification: "Notification" in window,
    standalone,
    platform,
  });
  return { support, platform, permission: "Notification" in window ? Notification.permission : "indisponivel" };
}

/** Service worker do app pronto (registrado pelo próprio app em produção). null = sem SW neste ambiente. */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration("/").catch(() => undefined);
  if (existing?.active) return existing;
  return Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 6000))]);
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await registration();
  return reg ? reg.pushManager.getSubscription().catch(() => null) : null;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export interface DeviceSubscriptionInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: PushPlatform;
}

export function toInput(sub: PushSubscription, platform: PushPlatform): DeviceSubscriptionInput | null {
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return null;
  return { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, platform };
}

/** Inscreve este aparelho (a permissão já precisa estar concedida). */
export async function subscribeDevice(publicKey: string, platform: PushPlatform): Promise<DeviceSubscriptionInput | null> {
  const reg = await registration();
  if (!reg) return null;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  return toInput(sub, platform);
}

/** Desinscreve este aparelho; devolve o endereço que existia (para apagar no servidor). */
export async function unsubscribeDevice(): Promise<string | null> {
  const sub = await currentSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => false);
  return endpoint;
}

/**
 * Pede a permissão. PRECISA ser chamada direto no toque (sem `await` antes), senão o iPhone recusa.
 * Navegadores antigos usam callback em vez de Promise.
 */
export function requestPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) return Promise.resolve("denied");
  return new Promise((resolve) => {
    const r = Notification.requestPermission((p) => resolve(p));
    if (r && typeof r.then === "function") r.then(resolve, () => resolve("default"));
  });
}
