import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private redisClient!: Redis;

  onModuleInit() {
    const host = process.env.REDIS_HOST || 'localhost';
    const port = parseInt(process.env.REDIS_PORT || '6379', 10);
    const password = process.env.REDIS_PASSWORD || undefined;
    this.redisClient = new Redis({
      host,
      port,
      password,
    });
  }

  onModuleDestroy() {
    this.redisClient.disconnect();
  }

  async get(key: string): Promise<string | null> {
    return this.redisClient.get(key);
  }

  async setWithExpiry(key: string, value: string, seconds: number): Promise<void> {
    await this.redisClient.set(key, value, 'EX', seconds);
  }

  async reserveWithExpiry(key: string, seconds: number): Promise<boolean> {
    return (await this.redisClient.set(key, '1', 'EX', seconds, 'NX')) === 'OK';
  }

  // Thêm token vào blacklist với thời gian sống (TTL)
  async addToBlacklist(token: string, remainingSeconds: number): Promise<void> {
    const key = `blacklist:${token}`;
    await this.redisClient.set(key, '1', 'EX', remainingSeconds);
  }

  // Kiểm tra token có trong blacklist không
  async isBlacklisted(token: string): Promise<boolean> {
    const key = `blacklist:${token}`;
    const result = await this.redisClient.get(key);
    return result !== null;
  }
}
