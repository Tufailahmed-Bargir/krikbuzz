import { z } from "zod";
export const message = z.strictObject({
  text: z.string().normalize("NFKC").trim().min(1, "Write a message.").max(300),
});
export type ChatRow = {
  id: number;
  text: string;
  user: { name: string };
  createdAt: string;
};
