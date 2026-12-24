import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import process from "node:process";
const files = [
  ...new Set(
    execFileSync(
      "git",
      ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
      { encoding: "utf8" },
    )
      .split("\0")
      .filter(Boolean),
  ),
];
const flagged = [];
for (const file of files) {
  if (/^\.env/.test(file) && !file.endsWith(".example")) {
    flagged.push(file);
    continue;
  }
  const text = readFileSync(file, "utf8");
  const privateKey = /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(
    text,
  );
  const serviceKey = /sb_secret_[A-Za-z0-9_-]{20,}/.test(text);
  const privilegedJwt = [
    ...text.matchAll(/eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g),
  ].some((m) => {
    try {
      return (
        JSON.parse(Buffer.from(m[1], "base64url").toString()).role ===
        "service_role"
      );
    } catch {
      return false;
    }
  });
  if (privateKey || serviceKey || privilegedJwt) flagged.push(file);
}
if (flagged.length) {
  process.stderr.write("Possible secrets in: " + flagged.join(", ") + "\n");
  process.exitCode = 1;
} else
  process.stdout.write(
    `No private-key/service-key patterns found in ${files.length} tracked and nonignored files. This is not a credential revocation audit.\n`,
  );
