import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"

const password = readFileSync(new URL("../.biddesk-password", import.meta.url), "utf8").trim()
const payload = JSON.stringify({
  css: readFileSync(new URL("../biddesk-src/styles.css", import.meta.url), "utf8"),
  deals: readFileSync(new URL("../biddesk-src/deals.js", import.meta.url), "utf8"),
  app: readFileSync(new URL("../biddesk-src/app.js", import.meta.url), "utf8"),
})

const salt = randomBytes(16)
const iv = randomBytes(12)
const key = pbkdf2Sync(password, salt, 120000, 32, "sha256")
const cipher = createCipheriv("aes-256-gcm", key, iv)
const ciphertext = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()])
const tag = cipher.getAuthTag()

const packed = {
  salt: salt.toString("base64"),
  iv: iv.toString("base64"),
  tag: tag.toString("base64"),
  data: ciphertext.toString("base64"),
}

const check = createDecipheriv("aes-256-gcm", key, iv)
check.setAuthTag(tag)
const roundTrip = Buffer.concat([check.update(ciphertext), check.final()]).toString("utf8")
if (!roundTrip.includes("How Dana negotiates")) {
  throw new Error("Sealed payload did not round-trip")
}

writeFileSync(
  new URL("../public/biddesk/payload.enc.json", import.meta.url),
  JSON.stringify(packed),
)
console.log(`Sealed ${payload.length} bytes`)
