import { NextResponse } from "next/server";import * as shared from "../[collection]/route";import { getDb } from "@/lib/db";import { getUserFromRequest } from "@/lib/auth";
export async function POST(req:Request){const auth=await getUserFromRequest(req);if(!auth)return NextResponse.json({error:"Unauthorized"},{status:401});const {name,description,severity="medium",pattern=""}=await req.json();if(!name||!description)return NextResponse.json({error:"Name and description are required"},{status:400});const db=await getDb();const result=await db.collection("rules").insertOne({userId:auth.id,name:String(name).slice(0,100),description:String(description).slice(0,500),severity,pattern:String(pattern).slice(0,200),enabled:true,createdAt:new Date()});return NextResponse.json({id:result.insertedId.toString()},{status:201})}


const ctx = { params: Promise.resolve({ collection: "rules" }) };
export const GET = (req: Request) => shared.GET(req, ctx);
export const PATCH = (req: Request) => shared.PATCH(req, ctx);
export const DELETE = (req: Request) => shared.DELETE(req, ctx);
