import { NextResponse } from "next/server";
import { kv } from "@/lib/kv";
import { blobToken } from "@/lib/blob-token";

export async function GET() {
  const store = kv();
  let ok = false;
  let ms = -1;
  try {
    const t = Date.now();
    const n = await store.incr("health:ping");
    ms = Date.now() - t;
    ok = n > 0;
  } catch {}
  return NextResponse.json({ redis: !store.isMemory, redisOk: ok, redisMs: ms, region: process.env.VERCEL_REGION || null, blob: !!(blobToken() || process.env.BLOB_STORE_ID), blobAuth: blobToken() ? "token" : process.env.BLOB_STORE_ID ? "oidc" : "none" });
}
