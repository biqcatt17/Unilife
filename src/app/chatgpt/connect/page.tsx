import ChatGPTConnectClient from "./ChatGPTConnectClient";

export const dynamic = "force-dynamic";

export default async function ChatGPTConnectPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const values = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") query.set(key, value);
  }
  return <ChatGPTConnectClient query={query.toString()} />;
}
