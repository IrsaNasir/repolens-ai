import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";
export const metadata: Metadata = { title: "RepoLens AI | Project Intelligence", description: "Understand your repository with evidence-based code analysis.", icons: { icon: "/repolens-mark.png" } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: `try{document.documentElement.dataset.theme=localStorage.getItem("repolens_theme")||"dark"}catch(e){}` }} /></head><body><AppProviders>{children}</AppProviders></body></html>; }
