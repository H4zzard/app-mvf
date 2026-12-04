"use server";
/**
 * Pedido de reprodução de um vídeo viral. Recebe SÓ o ID; reautoriza no servidor (sessão,
 * matrícula ativa, item no catálogo, status publicado) e devolve uma URL temporária do Storage.
 * Nunca aceita caminho de arquivo vindo do navegador.
 */
import { getViewer } from "@/lib/auth/viewer";
import { resolvePlayback, type PlaybackResult } from "@/lib/virais/server";

export async function requestViralPlayback(id: unknown): Promise<PlaybackResult> {
  try {
    return await resolvePlayback(await getViewer(), id);
  } catch {
    return { ok: false, code: "unavailable" }; // falha de banco/Auth: fecha, sem detalhe
  }
}
