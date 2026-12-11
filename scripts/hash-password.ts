import { createInterface } from "readline";
import { hashPassword } from "../src/lib/crypto";
const rl = createInterface({ input: process.stdin, output: process.stdout });
rl.question("Enter the new admin password: ", (pw) => {
  if (!pw || pw.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }
  console.log("\nPut this in your .env as ADMIN_PASSWORD_HASH:");
  console.log(hashPassword(pw));
  rl.close();
});
