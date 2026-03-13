function createRateLimiter(options) {
  const {
    minUpdateIntervalMs,
    rateLimitWindowMs,
    rateLimitMaxRequests,
    rateLimitBlockMs
  } = options;

  const ipRateStateMap = new Map();

  function check(ip, now = Date.now()) {
    const currentState = ipRateStateMap.get(ip) || {
      windowStartAt: now,
      requestCount: 0,
      blockedUntil: 0,
      lastUpdateAt: 0
    };

    if (currentState.blockedUntil > now) {
      return {
        limited: true,
        code: "RATE_LIMIT_BLOCKED",
        message: "触发限流，请稍后再试",
        retryAfterMs: currentState.blockedUntil - now
      };
    }

    if (now - currentState.lastUpdateAt < minUpdateIntervalMs) {
      return {
        limited: true,
        code: "TOO_FREQUENT",
        message: "提交过于频繁，请稍后再试",
        retryAfterMs: minUpdateIntervalMs - (now - currentState.lastUpdateAt)
      };
    }

    if (now - currentState.windowStartAt > rateLimitWindowMs) {
      currentState.windowStartAt = now;
      currentState.requestCount = 0;
    }

    currentState.requestCount += 1;
    currentState.lastUpdateAt = now;

    if (currentState.requestCount > rateLimitMaxRequests) {
      currentState.blockedUntil = now + rateLimitBlockMs;
      ipRateStateMap.set(ip, currentState);
      return {
        limited: true,
        code: "RATE_LIMIT_WINDOW",
        message: "提交次数过多，已临时封禁",
        retryAfterMs: rateLimitBlockMs
      };
    }

    ipRateStateMap.set(ip, currentState);
    return { limited: false };
  }

  function sweep(now = Date.now()) {
    for (const [ip, state] of ipRateStateMap.entries()) {
      const idleTooLong = now - state.lastUpdateAt > 2 * rateLimitWindowMs;
      const notBlocked = state.blockedUntil <= now;
      if (idleTooLong && notBlocked) {
        ipRateStateMap.delete(ip);
      }
    }
  }

  return {
    check,
    sweep
  };
}

module.exports = {
  createRateLimiter
};
