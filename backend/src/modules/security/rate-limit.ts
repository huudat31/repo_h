import { applyDecorators, CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, SetMetadata, UseGuards } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import { RedisService } from '../redis/redis.service';

const ruleKey = Symbol('rate-limit');
const maxLocalBuckets = 10_000;

type Rule = {
  name: string;
  addressLimit: number;
  windowMs: number;
  subject?: (request: Request) => unknown;
  subjectLimit?: number;
};

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, { expires: number; count: number }>();

  constructor(private readonly reflector: Reflector, private readonly redis: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.get<Rule>(ruleKey, context.getHandler());
    if (!rule) return true;
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const address = request.ip || request.socket.remoteAddress || 'unknown';
    const checks = [this.allowed(rule, 'address', address, rule.addressLimit)];
    const subject = rule.subject?.(request);
    if (rule.subjectLimit && typeof subject === 'string' && subject.trim()) {
      checks.push(this.allowed(rule, 'subject', subject.trim().toLowerCase().slice(0, 254), rule.subjectLimit));
    }
    if ((await Promise.all(checks)).every(Boolean)) return true;

    response.setHeader('Retry-After', Math.ceil(rule.windowMs / 1000));
    throw new HttpException('Bạn thao tác quá nhanh. Vui lòng thử lại sau.', HttpStatus.TOO_MANY_REQUESTS);
  }

  private async allowed(rule: Rule, scope: string, input: string, limit: number) {
    const key = `rate:${rule.name}:${scope}:${createHash('sha256').update(input).digest('hex')}`;
    const shared = await this.redis.incrementWindow(key, rule.windowMs);
    if (shared !== null) return shared <= limit;
    const now = Date.now();
    const old = this.buckets.get(key);
    if (old && old.expires > now) return ++old.count <= limit;
    this.buckets.delete(key);
    if (this.buckets.size >= maxLocalBuckets) this.buckets.delete(this.buckets.keys().next().value);
    this.buckets.set(key, { expires: now + rule.windowMs, count: 1 });
    return true;
  }
}

export const RateLimit = (rule: Rule) => applyDecorators(SetMetadata(ruleKey, rule), UseGuards(RateLimitGuard));
