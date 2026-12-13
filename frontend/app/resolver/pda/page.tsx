import { redirect } from "next/navigation";

export default function PdaRedirect() {
  redirect("/resolver/dados?tab=pda");
}
