export async function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function requestWithRetry(
  requestPromise: Promise<any>,
  { retries = 3, everyMs = 10_000 },
  retriesCount = 0
) {
  try {
    return await requestPromise;
  } catch (e) {
    console.log(e);
    const updatedCount = retriesCount + 1;
    if (updatedCount > retries) {
      return null;
    }
    await delay(everyMs);
    return await requestWithRetry(requestPromise, { retries, everyMs }, updatedCount);
  }
}
