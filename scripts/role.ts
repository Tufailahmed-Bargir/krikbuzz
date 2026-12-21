import "dotenv/config";
import { z } from "zod";
import { db } from "@/lib/db";

const [email, role] = z
  .tuple([z.email(), z.enum(["fan", "admin"])])
  .parse(process.argv.slice(2));
try {
  await db().user.update({
    where: { email: email.toLowerCase() },
    data: { role },
  });
  process.stdout.write("Role updated.\n");
} finally {
  await db().$disconnect();
}
