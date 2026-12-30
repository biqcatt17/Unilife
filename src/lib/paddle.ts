const PADDLE_API_VERSION = "1";

export function paddleApiUrl(path: string): string {
  const base = process.env.PADDLE_ENVIRONMENT === "sandbox"
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
  return `${base}${path}`;
}

export async function paddleApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const apiKey = process.env.PADDLE_API_KEY;
  if (!apiKey) throw new Error("Paddle API is not configured");

  const response = await fetch(paddleApiUrl(path), {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Paddle-Version": PADDLE_API_VERSION,
      ...init.headers,
    },
    cache: "no-store",
  });

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("Paddle API request failed", response.status);
    throw new Error("Paddle billing request failed");
  }
  return result as T;
}
