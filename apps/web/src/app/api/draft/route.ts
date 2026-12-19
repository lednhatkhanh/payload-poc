import { draftMode } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import {
  extractPayloadTokenFromCookie,
  resolveCmsOrigin,
  resolveRequestPublicOrigin,
  sanitizeRedirectPath,
  timingSafeEqualStrings,
} from '../../../lib/preview.ts';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const configuredSecret = process.env.DRAFT_PREVIEW_SECRET;
  const providedSecret =
    request.nextUrl.searchParams.get('previewSecret') ?? request.nextUrl.searchParams.get('secret');

  if (
    !configuredSecret ||
    !providedSecret ||
    !timingSafeEqualStrings(providedSecret, configuredSecret)
  ) {
    return NextResponse.json({ error: 'Invalid preview secret' }, { status: 401 });
  }

  const headers = new Headers();
  const cookieHeader = request.headers.get('cookie');
  const authHeader = request.headers.get('authorization');
  if (cookieHeader) {
    headers.set('cookie', cookieHeader);
  }
  if (authHeader) {
    headers.set('authorization', authHeader);
  } else {
    const token = extractPayloadTokenFromCookie(cookieHeader);
    if (token) {
      headers.set('authorization', `JWT ${token}`);
    }
  }

  let isAuthenticated = false;
  try {
    const meResponse = await fetch(`${resolveCmsOrigin()}/api/users/me`, {
      cache: 'no-store',
      headers,
    });
    if (meResponse.ok) {
      const meData = (await meResponse.json()) as { user?: unknown };
      isAuthenticated = Boolean(meData?.user);
    }
  } catch {
    return NextResponse.json({ error: 'Unable to verify CMS session' }, { status: 502 });
  }

  if (!isAuthenticated) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const targetPath = sanitizeRedirectPath(
    request.nextUrl.searchParams.get('path') ?? request.nextUrl.searchParams.get('redirect'),
  );

  const draft = await draftMode();
  draft.enable();

  return NextResponse.redirect(new URL(targetPath, resolveRequestPublicOrigin(request)));
}
