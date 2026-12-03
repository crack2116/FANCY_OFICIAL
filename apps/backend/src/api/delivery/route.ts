import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import fs from "fs"
import path from "path"

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  const candidates = [
    path.join(process.cwd(), "public", "panel", "delivery.html"),
    path.join(process.cwd(), "..", "..", "public", "panel", "delivery.html"),
  ]

  const file = candidates.find((candidate) => fs.existsSync(candidate))
  if (!file) {
    res.status(404).type("text/plain").send("Portal de delivery no encontrado.")
    return
  }

  res.setHeader("Cache-Control", "no-store, max-age=0")
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.type("html").send(fs.readFileSync(file, "utf8"))
}
