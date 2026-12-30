export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    resource: "https://unilife.live/api/mcp",
    authorization_servers: ["https://unilife.live"],
    scopes_supported: ["unilife.read"],
    bearer_methods_supported: ["header"],
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
