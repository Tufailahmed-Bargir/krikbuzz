import { exchange } from "@/features/auth/accounts";
export function POST(request: Request) {
  return exchange(request, false);
}
