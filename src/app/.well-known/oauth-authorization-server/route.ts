export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({
    issuer: "https://unilife.live",
    authorization_endpoint: "https://unilife.live/api/chatgpt/oauth/authorize",
    token_endpoint: "https://unilife.live/api/chatgpt/oauth/token",
    revocation_endpoint: "https://unilife.live/api/chatgpt/oauth/revoke",
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    authorization_response_iss_parameter_supported: true,
    client_id_metadata_document_supported: true,
    scopes_supported: ["unilife.read"],
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
