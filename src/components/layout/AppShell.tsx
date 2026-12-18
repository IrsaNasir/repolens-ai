"use client";
import {useEffect,useState} from "react";
import {useAccount} from "@/components/providers/useAccount";
import {Sidebar} from "./Sidebar";
import {AuthGuard} from "@/components/providers/AuthGuard";
import {Moon,Sun,PanelLeft} from "lucide-react";
export function AppShell({children}:{children:React.ReactNode}){
 const me=useAccount();const [collapsed,setCollapsed]=useState(()=>typeof window!=="undefined"&&localStorage.getItem("repolens_sidebar_collapsed")==="true");const [theme,setTheme]=useState<"dark"|"light">(()=>typeof window!=="undefined"&&localStorage.getItem("repolens_theme")==="light"?"light":"dark");
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem("repolens_theme",theme)},[theme]);
 useEffect(()=>{localStorage.setItem("repolens_sidebar_collapsed",String(collapsed))},[collapsed]);
 return <AuthGuard><div className={`shell ${collapsed?"sidebar-collapsed":""}`}><Sidebar collapsed={collapsed} onToggle={()=>setCollapsed(v=>!v)}/><main className="main"><header className="topbar"><div className="topbar-title"><b>Workspace</b><small>Repository intelligence / audit console</small></div><div className="top-actions"><button className="icon-btn mobile-collapse" onClick={()=>setCollapsed(v=>!v)} aria-label="Toggle navigation"><PanelLeft size={18}/></button><button className="theme-btn" onClick={()=>setTheme(t=>t==="dark"?"light":"dark")} aria-label="Toggle light and dark mode">{theme==="dark"?<Sun size={16}/>:<Moon size={16}/>}<span>{theme==="dark"?"Light mode":"Dark mode"}</span></button>{me&&<span className="pill">{me.role.toUpperCase()}</span>}<span className="avatar" title={me?.name}>{(me?.name?.[0]||"R").toUpperCase()}</span></div></header><div className="content">{children}<div className="footer-note">RepoLens AI · Evidence-based findings are decision support, not a security certification.</div></div></main></div></AuthGuard>
}
