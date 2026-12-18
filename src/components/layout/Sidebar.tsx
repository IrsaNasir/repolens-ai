"use client";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {LayoutDashboard,GitBranch,FileText,SlidersHorizontal,Database,LogOut,ScanSearch,Shield,Activity,Gauge,Boxes,Sparkles,GitCompare,ClipboardList,Bot,FolderKanban,Users,BookOpen,Settings,ChevronLeft,ChevronRight} from "lucide-react";
import {useAccount} from "@/components/providers/useAccount";
import {useAuth} from "@/components/providers/AppProviders";
import Image from "next/image";
const groups=[
 {label:"WORKSPACE",items:[["/dashboard","Overview",LayoutDashboard],["/repositories","Repository inspector",ScanSearch],["/projects","Projects",FolderKanban],["/assistant","AI assistant",Bot],["/analysis-jobs","Analysis jobs",Activity],["/repositories-list","Repositories",GitBranch]]},
 {label:"INTELLIGENCE",items:[["/bugs","Bug detection",Shield],["/security","Security center",Shield],["/code-quality","Code quality",Gauge],["/performance","Performance",Activity],["/dependencies","Dependencies",Boxes],["/ai-suggestions","AI suggestions",Sparkles]]},
 {label:"REPORTING",items:[["/reports","Audit reports",FileText],["/compare","Compare projects",GitCompare],["/submissions","Submissions report",Users],["/rules","Analysis rules",SlidersHorizontal]]},
 {label:"SYSTEM",items:[["/data-management","Data management",Database],["/documentation","Documentation",BookOpen],["/settings","Settings",Settings]]}
] as const;
export function Sidebar({collapsed,onToggle}:{collapsed:boolean;onToggle:()=>void}){
 const path=usePathname();const me=useAccount();const router=useRouter();const {setToken}=useAuth();
 return <aside className={`sidebar ${collapsed?"collapsed":""}`}>
  <div className="brand-row"><Link href="/dashboard" className="brand"><Image src="/repolens-mark.png" alt="RepoLens AI logo" width={42} height={42} className="brand-image"/><span className="brand-copy"><strong>RepoLens AI</strong><small>PROJECT INTELLIGENCE</small></span></Link><button className="collapse-btn" onClick={onToggle} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"}>{collapsed?<ChevronRight size={17}/>:<ChevronLeft size={17}/>}</button></div>
  <div className="sidebar-scroll">{groups.map(group=><div key={group.label}><div className="nav-label">{group.label}</div><nav className="nav-list">{group.items.filter(([href])=>href!=="/submissions"||me?.role==="admin").map(([href,label,Icon])=><Link title={collapsed?label:undefined} key={href} href={href} className={`nav-link ${path===href?"active":""}`}><Icon size={17}/><span className="nav-text">{label}</span></Link>)}</nav></div>)}</div>
  <div className="side-bottom"><ScanSearch size={17}/><p><b className="nav-text">Evidence-led analysis</b></p><span className="nav-text">Findings are based on accessible source files.</span></div>
  <button className="nav-link signout" title={collapsed?"Sign out":undefined} onClick={()=>{setToken(null);router.replace("/login")}}><LogOut size={17}/><span className="nav-text">Sign out</span></button>
 </aside>
}
