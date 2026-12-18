import type {Finding} from "@/lib/analyzer";
type PackageEntry={name:string;version:string};
function exactVersion(value:unknown){if(typeof value!=="string")return null;const v=value.trim().replace(/^[=v]/,"");return /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(v)?v:null}
function collectPackages(files:{path:string;content:string}[]):PackageEntry[]{
 const lock=files.find(f=>f.path==="package-lock.json");
 if(lock){try{const data=JSON.parse(lock.content);const packages=data.packages||{};const rows=Object.entries(packages).filter(([path])=>path.startsWith("node_modules/")).map(([path,value]:[string,any])=>({name:path.slice("node_modules/".length),version:exactVersion(value?.version)})).filter((x):x is PackageEntry=>!!x.version&&!!x.name);if(rows.length)return rows.slice(0,100)}catch{}}
 const manifest=files.find(f=>f.path==="package.json");if(!manifest)return [];
 try{const data=JSON.parse(manifest.content);return Object.entries({...data.dependencies,...data.devDependencies}).map(([name,value])=>({name,version:exactVersion(value)})).filter((x):x is PackageEntry=>!!x.version).slice(0,100)}catch{return []}
}
export async function auditNpmDependencies(files:{path:string;content:string}[]):Promise<{findings:Finding[];checked:number;available:boolean}>{
 const packages=collectPackages(files);if(!packages.length)return {findings:[],checked:0,available:false};
 try{
  const response=await fetch("https://api.osv.dev/v1/querybatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({queries:packages.map(p=>({package:{name:p.name,ecosystem:"npm"},version:p.version}))}),signal:AbortSignal.timeout(12000),cache:"no-store"});
  if(!response.ok)return {findings:[],checked:packages.length,available:false};
  const payload=await response.json() as {results?:{vulns?:{id:string;summary?:string;details?:string;database_specific?:{severity?:string}}[]}[]};
  const findings:Finding[]=[];(payload.results||[]).forEach((result,index)=>{for(const vuln of result.vulns||[]){const level=String(vuln.database_specific?.severity||"").toLowerCase();const severity:Finding["severity"]=level.includes("critical")?"critical":level.includes("high")?"high":level.includes("moderate")||level.includes("medium")?"medium":"low";findings.push({severity,area:"dependencies",category:"Dependency vulnerability",title:`${packages[index]?.name||"Package"} · ${vuln.id}`,description:vuln.summary||vuln.details?.slice(0,400)||"OSV reports a known advisory for this package version.",recommendation:"Review the advisory and update to a patched compatible version. Re-run analysis after updating."})}});
  return {findings,checked:packages.length,available:true};
 }catch{return {findings:[],checked:packages.length,available:false}}
}
