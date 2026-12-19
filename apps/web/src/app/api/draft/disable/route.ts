import { draftMode } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { resolveRequestPublicOrigin, sanitizeRedirectPath } from '../../../../lib/preview.ts';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const draft = await draftMode();
  draft.disable();

  const targetPath = sanitizeRedirectPath(
    request.nextUrl.searchParams.get('redirect') ?? request.nextUrl.searchParams.get('path'),
  );
  return NextResponse.redirect(new URL(targetPath, resolveRequestPublicOrigin(request)));
}
