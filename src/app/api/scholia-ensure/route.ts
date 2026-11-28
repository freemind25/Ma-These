import { NextResponse } from "next/server";
import { spawn } from "child_process";
import { existsSync } from "fs";

export const dynamic = "force-dynamic";

const SERVICE_URL = "http://127.0.0.1:3020/api/health";
const CWD = "/home/z/my-project/mini-services/scholia";

async function isUp(): Promise<boolean> {
  try {
    const res = await fetch(SERVICE_URL, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    return res.ok;
  } catch {
    return false;
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Vérifie que le mini-service Scholia (port 3020) est en vie et le relance au besoin.
 * La sandbox peut tuer les processus détachés entre les cycles : l'UI appelle
 * cette route quand un appel au service échoue, pour auto-guérison.
 */
export async function GET() {
  if (await isUp()) {
    return NextResponse.json({ status: "up" });
  }
  if (!existsSync(`${CWD}/package.json`)) {
    return NextResponse.json({ status: "missing", detail: "mini-services/scholia absent" }, { status: 500 });
  }
  try {
    const child = spawn("bun", ["run", "start"], {
      cwd: CWD,
      detached: true,
      stdio: ["ignore", "ignore", "ignore"],
      env: { ...process.env },
    });
    child.unref();
  } catch (e) {
    return NextResponse.json({ status: "error", detail: String(e) }, { status: 500 });
  }
  // Laisser uvicorn démarrer (import app + opening port)
  for (const wait of [2000, 3000, 4000]) {
    await sleep(wait);
    if (await isUp()) {
      return NextResponse.json({ status: "restarted" });
    }
  }
  return NextResponse.json({ status: "down", detail: "relance sans confirmation" }, { status: 503 });
}
