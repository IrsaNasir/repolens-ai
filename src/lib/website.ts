import { lookup } from "node:dns/promises";

const PRIVATE=/^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::|f[cd]|fe80)/i;
// Blocks requests to the server's own network, including through redirects.
async function publicFetch(url:URL,init:RequestInit):Promise<Response>{
  for(let hop=0;hop<5;hop++){
    const addresses=await lookup(url.hostname.replace(/^\[|\]$/g,""),{all:true});
    if(addresses.some(a=>PRIVATE.test(a.address)))throw new Error("Local network URLs are not supported.");
    const res=await fetch(url,{...init,redirect:"manual"});
    const next=res.headers.get("location");
    if(res.status<300||res.status>=400||!next)return res;
    url=new URL(next,url);
    if(!["http:","https:"].includes(url.protocol))break;
  }
  throw new Error("Too many redirects.");
}
export async function inspectWebsite(input:string){const u=new URL(input);if(!["http:","https:"].includes(u.protocol))throw new Error("Only HTTP/HTTPS website URLs are supported.");const res=await publicFetch(u,{headers:{"User-Agent":"RepoLensAI-SiteInspector/1.0"},signal:AbortSignal.timeout(12000)});const html=(await res.text()).slice(0,500000);const title=html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g,"").trim()||"Title not found";const findings:any[]=[];if(!/^https:/i.test(res.url))findings.push({area:"web",severity:"medium",category:"Transport",title:"Final URL is not HTTPS",description:"The inspected page did not finish on an HTTPS URL.",recommendation:"Use HTTPS and redirect HTTP traffic to HTTPS."});if(!/<meta[^>]+name=["']description["']/i.test(html))findings.push({area:"web",severity:"low",category:"SEO/Metadata",title:"Meta description not detected",description:"The fetched HTML did not include a meta description tag.",recommendation:"Add a concise page-specific meta description."});if(!/<h1\b/i.test(html))findings.push({area:"web",severity:"low",category:"Accessibility/Structure",title:"No H1 detected",description:"No H1 heading was found in the fetched HTML.",recommendation:"Provide a clear primary heading where appropriate."});if(!/<meta[^>]+name=["']viewport["']/i.test(html))findings.push({area:"web",severity:"low",category:"Responsive design",title:"Viewport meta tag not detected",description:"The HTML did not include a viewport meta tag.",recommendation:"Add a responsive viewport meta tag."});if(!/<title[^>]*>\s*[^<]+/i.test(html))findings.push({area:"web",severity:"low",category:"SEO/Metadata",title:"Page title not detected",description:"The fetched HTML did not contain a meaningful title.",recommendation:"Add a descriptive page title."});return {url:res.url,status:res.status,title,contentType:res.headers.get("content-type"),bytes:html.length,findings,summary:`Inspected the publicly fetched HTML response only (${html.length} characters). This cannot reveal backend source code, private files, or server-side logic.`}}
