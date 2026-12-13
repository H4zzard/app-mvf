import { TEST_MODE } from "@/lib/jornada-dani/boas-vindas";

/** D196: aviso fixo do modo de teste da jornada (só aparece para a conta autorizada pela equipe). */
export function TestModeNote() {
  return (
    <p role="note" className="mx-auto mb-3 w-full max-w-[400px] rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm font-semibold text-accent">
      {TEST_MODE.banner}
    </p>
  );
}
