const CHECK_INTERVAL_MS = 5_000;
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_FAILED_CHECKS = 3;

// Same default as in @swmansion/smelter-node.
const SMELTER_API_PORT = Number(process.env.SMELTER_API_PORT) || 8000;

/**
 * Exits when the Smelter process is dead or stuck (e.g. after a GPU driver hang), so the container
 * is restarted. `/status` needs the pipeline lock, so it does not respond if the pipeline is stuck.
 */
export async function monitorSmelter(): Promise<void> {
  let failedChecks = 0;
  while (failedChecks < MAX_FAILED_CHECKS) {
    await new Promise(res => setTimeout(res, CHECK_INTERVAL_MS));
    try {
      const response = await fetch(`http://127.0.0.1:${SMELTER_API_PORT}/status`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      // Read the body, otherwise the connection is not released.
      await response.text();
      if (!response.ok) {
        throw new Error(`Unexpected response status ${response.status}`);
      }
      failedChecks = 0;
    } catch (err: any) {
      failedChecks += 1;
      console.error(`Smelter health check failed (${failedChecks}/${MAX_FAILED_CHECKS})`, err);
    }
  }
  console.error('Smelter is not responding, exiting for restart');
  process.exit(1);
}
