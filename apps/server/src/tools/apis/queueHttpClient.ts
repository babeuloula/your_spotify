import { logger } from "../logger";

export type RequestPriority = "normal" | "high";

interface HttpClientRequestConfig {
  method: string;
  url: string;
  data?: any;
  // Send `data` (a string) as is instead of as JSON, e.g. a base64 image
  rawBody?: boolean;
  params?: Record<string, string>;
  headers?: Record<string, string>;
  priority?: RequestPriority;
  retry429MaxAttempts?: number;
  /**
   * Fail with a RateLimitedError instead of waiting when the server asks to
   * wait longer than this (Retry-After). Use it for requests a user is
   * actively waiting on, so they get an error instead of a hanging request.
   */
  maxRetryAfterMs?: number;
}

interface HttpClientResponse<T> {
  status: number;
  statusText: string;
  data: T;
}

interface QueueItem<T = any> {
  config: HttpClientRequestConfig;
  resolve: (value: HttpClientResponse<T>) => void;
  reject: (reason?: unknown) => void;
  retry429AttemptCount: number;
}

interface QueueState {
  highPriorityQueue: QueueItem<any>[];
  normalPriorityQueue: QueueItem<any>[];
  isProcessingQueue: boolean;
  rateLimitedUntil: number;
  /** When the last request was sent, to space them out */
  lastRequestAt: number;
  /** Minimum delay between two requests (high priority ones excepted) */
  minRequestIntervalMs: number;
  /** Called when the server asks to wait a long time (Retry-After) */
  onLongRateLimit?: (rateLimitedUntil: number) => void;
}

export class HttpError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly body: string;

  constructor(options: { status: number; statusText: string; body: string }) {
    super(
      `HTTP error! status: ${options.status}, statusText: ${options.statusText}, body: ${options.body}`,
    );
    this.status = options.status;
    this.statusText = options.statusText;
    this.body = options.body;
  }
}

export class RateLimitedError extends HttpError {
  public readonly retryAfterMs: number;

  constructor(retryAfterMs: number) {
    super({
      status: 429,
      statusText: "Too Many Requests",
      body: `Rate limited, retry after ${Math.ceil(retryAfterMs / 1000)}s`,
    });
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Longest Retry-After a user-facing request is allowed to wait for before
 * failing with a RateLimitedError.
 */
export const USER_FACING_MAX_RETRY_AFTER_MS = 10_000;

const DEFAULT_RETRY_429_MAX_ATTEMPTS = 5;
const REQUEST_TIMEOUT_MS = 30_000;
const DEFAULT_RETRY_AFTER_MS = 1000;
/**
 * Retry-After delays from this one on are logged as warnings: the requests
 * (an import, the sync loop) are paused, not stuck, and will resume.
 */
const LOG_RETRY_AFTER_FROM_MS = 60 * 1000;

function formatDuration(ms: number) {
  const totalMinutes = Math.ceil(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0
    ? `${hours}h${String(minutes).padStart(2, "0")}`
    : `${minutes}min`;
}

function getRateLimitRemainingMs(queueState: QueueState) {
  return Math.max(0, queueState.rateLimitedUntil - Date.now());
}

function exceedsMaxRetryAfter(
  config: HttpClientRequestConfig,
  delayMs: number,
) {
  return (
    config.maxRetryAfterMs !== undefined && delayMs > config.maxRetryAfterMs
  );
}

function createQueueState(minRequestIntervalMs = 0): QueueState {
  return {
    highPriorityQueue: [],
    normalPriorityQueue: [],
    isProcessingQueue: false,
    rateLimitedUntil: 0,
    lastRequestAt: 0,
    minRequestIntervalMs,
  };
}

export class QueuedHttpClientFactory {
  private readonly queueState: QueueState;

  constructor(
    private readonly options: {
      baseURL: string;
      headers: Record<string, string>;
      /**
       * Minimum delay between two requests. Spotify answers a burst of
       * requests (a big import) with a Retry-After of up to a day, a steady
       * pace stays under its limit. High priority requests are not delayed.
       */
      minRequestIntervalMs?: number;
    },
  ) {
    this.queueState = createQueueState(options.minRequestIntervalMs);
  }

  getRateLimitRemainingMs() {
    return getRateLimitRemainingMs(this.queueState);
  }

  /** Rate limit known from before a restart: no request is sent until then */
  restoreRateLimit(rateLimitedUntil: number) {
    this.queueState.rateLimitedUntil = Math.max(
      this.queueState.rateLimitedUntil,
      rateLimitedUntil,
    );
  }

  /** Called on every Retry-After long enough to be worth persisting */
  onLongRateLimit(listener: (rateLimitedUntil: number) => void) {
    this.queueState.onLongRateLimit = listener;
  }

  createClient(headers: Record<string, string>) {
    const mergedHeaders = { ...this.options.headers, ...headers };
    return new QueuedHttpClient(
      this.options.baseURL,
      mergedHeaders,
      this.queueState,
    );
  }
}

export class QueuedHttpClient {
  constructor(
    private readonly baseURL: string,
    private readonly headers: Record<string, string>,
    private readonly queueState: QueueState = createQueueState(),
  ) {}

  request<T = any>(
    config: HttpClientRequestConfig,
  ): Promise<HttpClientResponse<T>> {
    return new Promise<HttpClientResponse<T>>((resolve, reject) => {
      const remainingMs = getRateLimitRemainingMs(this.queueState);
      if (exceedsMaxRetryAfter(config, remainingMs)) {
        reject(new RateLimitedError(remainingMs));
        return;
      }

      const queueItem: QueueItem<T> = {
        config: {
          ...config,
          headers: { ...this.headers, ...config.headers },
          url: config.url.startsWith("http")
            ? config.url
            : this.baseURL + config.url,
        },
        resolve,
        reject,
        retry429AttemptCount: 0,
      };

      this.enqueue(queueItem);

      this.processQueue();
    });
  }

  get<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "get", url });
  }

  delete<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "delete", url });
  }

  head<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "head", url });
  }

  options<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "options", url });
  }

  post<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "post", url });
  }

  put<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "put", url });
  }

  patch<T = any>(url: string, config?: Partial<HttpClientRequestConfig>) {
    return this.request<T>({ ...config, method: "patch", url });
  }

  private processQueue() {
    if (this.queueState.isProcessingQueue) {
      return;
    }

    const next = this.dequeueNext();
    if (!next) {
      return;
    }

    this.queueState.isProcessingQueue = true;

    this.execute(next)
      .catch((error) => {
        next.reject(error);
      })
      .finally(() => {
        this.queueState.isProcessingQueue = false;
        this.processQueue();
      });
  }

  private async execute<T = any>(queueItem: QueueItem<T>) {
    const url = new URL(queueItem.config.url);

    if (queueItem.config.params) {
      Object.entries(queueItem.config.params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const payload: RequestInit = {
      method: queueItem.config.method,
      headers: queueItem.config.headers,
      body: queueItem.config.data
        ? queueItem.config.rawBody
          ? queueItem.config.data
          : JSON.stringify(queueItem.config.data)
        : undefined,
      credentials: "include",
      // A request that never answers would otherwise block the whole queue
      // (every Spotify call, including the sync loop) forever
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    };

    // A rate limit restored after a restart was never slept on: wait for it
    // here instead of getting blocked again (possibly for longer)
    const rateLimitRemainingMs = getRateLimitRemainingMs(this.queueState);
    if (rateLimitRemainingMs > 0) {
      if (exceedsMaxRetryAfter(queueItem.config, rateLimitRemainingMs)) {
        throw new RateLimitedError(rateLimitRemainingMs);
      }
      await this.sleep(rateLimitRemainingMs);
    }

    if (queueItem.config.priority !== "high") {
      const waitMs =
        this.queueState.lastRequestAt +
        this.queueState.minRequestIntervalMs -
        Date.now();
      if (waitMs > 0) {
        await this.sleep(waitMs);
      }
    }
    this.queueState.lastRequestAt = Date.now();

    const response = await fetch(url, payload);

    if (!response.ok) {
      const text = await response.text();

      if (response.status !== 429) {
        throw new HttpError({
          status: response.status,
          statusText: response.statusText,
          body: text,
        });
      }

      const maxAttempts =
        queueItem.config.retry429MaxAttempts ?? DEFAULT_RETRY_429_MAX_ATTEMPTS;

      const retryAfterMs = this.parseRetryAfterHeader(response);
      this.registerRateLimit(retryAfterMs);

      if (exceedsMaxRetryAfter(queueItem.config, retryAfterMs)) {
        throw new RateLimitedError(retryAfterMs);
      }

      if (queueItem.retry429AttemptCount >= maxAttempts) {
        throw new HttpError({
          status: response.status,
          statusText: response.statusText,
          body: text,
        });
      }

      queueItem.retry429AttemptCount += 1;
      this.requeue(queueItem);

      const until = new Date(Date.now() + retryAfterMs).toISOString();
      const message =
        `Rate limited by ${url.host} on ${url.pathname}, pausing requests ` +
        `for ${formatDuration(retryAfterMs)} (until ${until}) as asked by ` +
        `Retry-After, attempt ${queueItem.retry429AttemptCount}/${maxAttempts}`;
      if (retryAfterMs >= LOG_RETRY_AFTER_FROM_MS) {
        logger.warn(message);
      } else {
        logger.debug(message);
      }

      await this.sleep(retryAfterMs);
      return;
    }

    // Some endpoints answer without a body (204 No Content, or an empty 200
    // for some Spotify player commands)
    const text = await response.text();
    const data = text ? JSON.parse(text) : undefined;
    queueItem.resolve({
      data,
      status: response.status,
      statusText: response.statusText,
    });
  }

  private registerRateLimit(retryAfterMs: number) {
    this.queueState.rateLimitedUntil = Math.max(
      this.queueState.rateLimitedUntil,
      Date.now() + retryAfterMs,
    );
    if (retryAfterMs >= LOG_RETRY_AFTER_FROM_MS) {
      this.queueState.onLongRateLimit?.(this.queueState.rateLimitedUntil);
    }

    // Requests that must not wait that long are failed right away instead of
    // sitting in the queue until the rate limit is over.
    const rejectIfTooLong = (queue: QueueItem<any>[]) =>
      queue.filter((item) => {
        if (!exceedsMaxRetryAfter(item.config, retryAfterMs)) {
          return true;
        }
        item.reject(new RateLimitedError(retryAfterMs));
        return false;
      });

    this.queueState.highPriorityQueue = rejectIfTooLong(
      this.queueState.highPriorityQueue,
    );
    this.queueState.normalPriorityQueue = rejectIfTooLong(
      this.queueState.normalPriorityQueue,
    );
  }

  private requeue(queueItem: QueueItem<any>) {
    if (queueItem.config.priority === "high") {
      this.queueState.highPriorityQueue.unshift(queueItem);
      return;
    }
    this.queueState.normalPriorityQueue.unshift(queueItem);
  }

  private enqueue(queueItem: QueueItem<any>) {
    if (queueItem.config.priority === "high") {
      this.queueState.highPriorityQueue.push(queueItem);
      return;
    }

    this.queueState.normalPriorityQueue.push(queueItem);
  }

  private dequeueNext() {
    return (
      this.queueState.highPriorityQueue.shift() ??
      this.queueState.normalPriorityQueue.shift()
    );
  }

  private parseRetryAfterHeader(response: Response) {
    const retryAfter = response.headers.get("retry-after");
    if (!retryAfter) {
      return DEFAULT_RETRY_AFTER_MS;
    }

    const retryAfterValue = Array.isArray(retryAfter)
      ? retryAfter[0]
      : retryAfter;

    const retryAfterAsNumber = Number(retryAfterValue);
    if (!Number.isNaN(retryAfterAsNumber)) {
      return Math.max(0, retryAfterAsNumber * 1000);
    }

    const retryAtTimestamp = Date.parse(retryAfterValue);
    if (Number.isNaN(retryAtTimestamp)) {
      return DEFAULT_RETRY_AFTER_MS;
    }

    return Math.max(0, retryAtTimestamp - Date.now());
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}
