import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"

const password = readFileSync(new URL("../.biddesk-password", import.meta.url), "utf8").trim()
const formKey = readFileSync(new URL("../.biddesk-web3forms", import.meta.url), "utf8").trim()
if (!formKey) throw new Error("Missing Web3Forms access key")
const appSource = readFileSync(new URL("../biddesk-src/app.js", import.meta.url), "utf8")
if (!appSource.includes("__WEB3FORMS_ACCESS_KEY__")) {
  throw new Error("Feedback form key placeholder is missing")
}
const payload = JSON.stringify({
  css: readFileSync(new URL("../biddesk-src/styles.css", import.meta.url), "utf8"),
  deals: readFileSync(new URL("../biddesk-src/deals.js", import.meta.url), "utf8"),
  app: appSource.replace(
    'const WEB3FORMS_ACCESS_KEY = "__WEB3FORMS_ACCESS_KEY__"',
    `const WEB3FORMS_ACCESS_KEY = ${JSON.stringify(formKey)}`,
  ),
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
const unpacked = JSON.parse(roundTrip)
if (!roundTrip.includes("How Dana negotiates") || !unpacked.app.includes(`const WEB3FORMS_ACCESS_KEY = ${JSON.stringify(formKey)}`)) {
  throw new Error("Sealed payload did not round-trip")
}

const packedText = JSON.stringify(packed)
if (packedText.includes(formKey)) {
  throw new Error("Sealed payload exposed the form key")
}
writeFileSync(
  new URL("../public/biddesk/payload.enc.json", import.meta.url),
  packedText,
)
console.log(`Sealed ${payload.length} bytes`)
