import { execFileSync } from "node:child_process"
import { createConnection } from "node:net"
import { isAbsolute, join } from "node:path"

// A restored development workspace can have its database files but no running
// server. Only an explicitly configured, existing loopback cluster may start.
function listening(port) {
  return new Promise(resolve => {
    const socket = createConnection({ host: "127.0.0.1", port })
    const finish = result => { socket.destroy(); resolve(result) }
    socket.setTimeout(1500, () => finish(false))
    socket.once("connect", () => finish(true))
    socket.once("error", () => finish(false))
  })
}

export async function ensurePreviewPostgres() {
  const { PREVIEW_PG_CTL: ctl, PREVIEW_PG_DATA: data, DATABASE_URL: url } = process.env
  if (!ctl || !data || !url || !isAbsolute(ctl) || !isAbsolute(data)) return
  if (process.env.NODE_ENV !== "development" || process.env.NEXT_PUBLIC_APP_ENV !== "development" ||
      process.env.DATABASE_ADAPTER !== "pg") return

  const target = new URL(url)
  const port = Number(target.port)
  if (!["postgres:", "postgresql:"].includes(target.protocol) || target.hostname !== "127.0.0.1" ||
      !Number.isInteger(port) || port < 1024 || port > 65535 || await listening(port)) return

  try {
    execFileSync(ctl, [
      "-D", data, "-l", join(data, "preview.log"), "-o", `-p ${port} -h 127.0.0.1 -k .`,
      "-w", "-t", "20", "start",
    ], { env: { PATH: process.env.PATH, LANG: "C.UTF-8" }, stdio: "ignore" })
  } catch {
    // Multiple development workers may start together. A concurrent start
    // is fine, but never replace or reinitialize a cluster on failure.
    if (!await listening(port)) throw new Error("Local preview PostgreSQL is unavailable. Check the cluster's preview.log.")
  }
}
