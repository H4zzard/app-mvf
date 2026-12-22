import { redirect } from "next/navigation";

/** Lives agora ficam dentro da Tribo (D202). O endereço antigo leva à aba certa. */
export default function Page() {
  redirect("/comunidade?canal=lives");
}
