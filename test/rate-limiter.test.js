const test = require("node:test");
const assert = require("node:assert/strict");

const { createRateLimiter } = require("../server/rate-limiter");

test("限流器：最小间隔和窗口封禁生效", () => {
  const limiter = createRateLimiter({
    minUpdateIntervalMs: 200,
    rateLimitWindowMs: 1000,
    rateLimitMaxRequests: 2,
    rateLimitBlockMs: 500
  });

  const ip = "127.0.0.1";
  const t0 = 1000;

  const first = limiter.check(ip, t0);
  assert.equal(first.limited, false);

  const tooFrequent = limiter.check(ip, t0 + 100);
  assert.equal(tooFrequent.limited, true);
  assert.equal(tooFrequent.code, "TOO_FREQUENT");

  const second = limiter.check(ip, t0 + 220);
  assert.equal(second.limited, false);

  const blocked = limiter.check(ip, t0 + 500);
  assert.equal(blocked.limited, true);
  assert.equal(blocked.code, "RATE_LIMIT_WINDOW");
});

test("限流器：清理闲置记录", () => {
  const limiter = createRateLimiter({
    minUpdateIntervalMs: 50,
    rateLimitWindowMs: 1000,
    rateLimitMaxRequests: 10,
    rateLimitBlockMs: 500
  });

  const ip = "10.0.0.1";
  limiter.check(ip, 1000);
  limiter.sweep(4000);

  const next = limiter.check(ip, 4100);
  assert.equal(next.limited, false);
});
