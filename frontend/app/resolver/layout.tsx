import type { Metadata } from "next";
import Workspace from "./Workspace";

export const metadata: Metadata = { title: "Resolver" };
export default function ResolverLayout({ children }: { children: React.ReactNode }) {
  return <Workspace>{children}</Workspace>;
}
