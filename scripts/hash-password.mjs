import { randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = randomBytes(SALT_LENGTH);
    scrypt(
      password,
      salt,
      KEY_LENGTH,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(
          `scrypt:${salt.toString("base64")}:${derivedKey.toString("base64")}`,
        );
      },
    );
  });
}

function readPasswordFromStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) {
      process.stderr.write("Password: ");
    }
    const rl = createInterface({
      input: process.stdin,
      terminal: false,
    });
    let resolved = false;
    rl.once("line", (line) => {
      resolved = true;
      rl.close();
      resolve(line.replace(/\r$/, ""));
    });
    rl.once("close", () => {
      if (!resolved) {
        resolve("");
      }
    });
  });
}

const password =
  process.argv[2] !== undefined
    ? process.argv[2]
    : await readPasswordFromStdin();

if (!password) {
  process.stderr.write("Error: password must not be empty.\n");
  process.exit(1);
}

const hash = await hashPassword(password);
process.stdout.write(`AUTH_PASSWORD_HASH=${hash}\n`);
