import { randomUUID } from "node:crypto";
import { connect } from "./redis";
let redis: ReturnType<typeof connect> | undefined;
export async function withinLimit(key: string, count: number, period: number) {
  redis ??= connect();
  const result = await redis.eval(
    `local t=redis.call('TIME')
 local now=t[1]*1000+math.floor(t[2]/1000)
 redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',now-ARGV[1])
 if redis.call('ZCARD',KEYS[1])>=tonumber(ARGV[2]) then return 0 end
 redis.call('ZADD',KEYS[1],now,ARGV[3])
 redis.call('PEXPIRE',KEYS[1],ARGV[1])
 return 1`,
    1,
    "limit:" + key,
    period,
    count,
    randomUUID(),
  );
  return result === 1;
}
