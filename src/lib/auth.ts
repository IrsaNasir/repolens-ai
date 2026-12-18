import { SignJWT, jwtVerify } from "jose";
const secret=()=>{const s=process.env.JWT_SECRET;if(!s||s.length<32)throw new Error("JWT_SECRET must contain at least 32 characters in .env.local");return new TextEncoder().encode(s)};
export async function signToken(user:{id:string;email:string}){return new SignJWT({email:user.email}).setProtectedHeader({alg:"HS256"}).setSubject(user.id).setIssuedAt().setExpirationTime("7d").sign(secret())}
export async function verifyToken(token:string){try{const {payload}=await jwtVerify(token,secret());return {id:payload.sub as string,email:payload.email as string}}catch{return null}}
export async function getUserFromRequest(req:Request){const header=req.headers.get("authorization");const token=header?.startsWith("Bearer ")?header.slice(7):null;return token?verifyToken(token):null}
