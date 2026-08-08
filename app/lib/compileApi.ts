import { NextRequest, NextResponse } from 'next/server';

// server-to-server fetch — not subject to browser CORS, unlike calling
// the Railway backend directly from the client in DeployPanel.tsx
const MONAD_API_BASE_URL = process.env.MONAD_API_BASE_URL ?? 'https://attest-api-production-65c9.up.railway.app';

export async function POST(request: NextRequest) {
  let body: string;
  try {
    body = await request.text();
  } catch {
    return NextResponse.json({ success: false, error: 'invalid request body' }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${MONAD_API_BASE_URL}/api/compile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'failed to reach the compiler backend';
    return NextResponse.json({ success: false, error: message }, { status: 502 });
  }

  const data = await upstream.text();
  return new NextResponse(data, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
  });
}