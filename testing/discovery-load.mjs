import { performance } from 'node:perf_hooks';

const base = process.env.KLEROGE_TEST_API?.trim() || 'http://127.0.0.1:3000/api/v1';
const requested = Number(process.env.KL_TEST_REQUESTS || '10000');
const concurrency = Number(process.env.KL_TEST_CONCURRENCY || '100');
if (!Number.isSafeInteger(requested) || !Number.isSafeInteger(concurrency) || requested < 1 || concurrency < 1 || concurrency > requested) {
  throw new Error('Set positive integer request and concurrency values, with concurrency no greater than requests.');
}
const durations = [];
const responses = {};
let scheduled = 0;
const started = performance.now();

async function worker() {
  while (scheduled < requested) {
    scheduled++;
    const startedRequest = performance.now();
    let result = 'network_error';
    try {
      const response = await fetch(`${base}/properties?country=NG&currency=USD`, { signal: AbortSignal.timeout(15000) });
      result = String(response.status);
      await response.arrayBuffer();
    } catch {
      // Distinguish timeouts and network failures from HTTP responses in the summary.
    }
    durations.push(performance.now() - startedRequest);
    responses[result] = (responses[result] ?? 0) + 1;
  }
}

await Promise.all(Array.from({ length: concurrency }, worker));
durations.sort((left, right) => left - right);
const percentile = fraction => Math.round(durations[Math.ceil(durations.length * fraction) - 1]);
console.log(JSON.stringify({
  requests: requested, concurrency, responses,
  elapsedMs: Math.round(performance.now() - started),
  p50Ms: percentile(0.50), p95Ms: percentile(0.95), p99Ms: percentile(0.99),
}));
if (responses['200'] !== requested) process.exitCode = 1;
