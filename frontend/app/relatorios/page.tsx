import type { Metadata } from "next";
import Relatorios from "./Relatorios";

export const metadata: Metadata = { title: "Relatórios" };
export default function Page() { return <Relatorios />; }
