"use client";
import { createContext, useContext, useEffect, useState } from "react";
type AuthContextType={token:string|null; setToken:(v:string|null)=>void; ready:boolean};
const AuthContext=createContext<AuthContextType>({token:null,setToken:()=>{},ready:false});
export function AppProviders({children}:{children:React.ReactNode}){const [token,setTokenState]=useState<string|null>(null);const [ready,setReady]=useState(false);useEffect(()=>{setTokenState(localStorage.getItem("repolens_token"));setReady(true)},[]);const setToken=(v:string|null)=>{if(v)localStorage.setItem("repolens_token",v);else localStorage.removeItem("repolens_token");setTokenState(v)};return <AuthContext.Provider value={{token,setToken,ready}}>{children}</AuthContext.Provider>}
export const useAuth=()=>useContext(AuthContext);
