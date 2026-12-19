import { revalidatePath, revalidateTag } from 'next/cache';
import { type NextRequest, NextResponse } from 'next/server';
import {
  isSafeInternalPath,
  isValidCacheTag,
  REVALIDATION_SIGNATURE_HEADER,
  verifyRevalidationSignature,
} from '../../../lib/preview.ts';

type RevalidationBody = {
  paths?: unknown;
  tags?: unknown;
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  const secret = process.env.REVALIDATION_SECRET ?? '';
  const signature = request.headers.get(REVALIDATION_SIGNATURE_HEADER);
  const rawBody = await request.text();

  if (!verifyRevalidationSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid revalidation signature' }, { status: 401 });
  }

  let body: RevalidationBody;
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    body = parsed as RevalidationBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const tags = Array.isArray(body.tags)
    ? Array.from(new Set(body.tags.filter(isValidCacheTag)))
    : [];
  const paths = Array.isArray(body.paths)
    ? Array.from(new Set(body.paths.filter(isSafeInternalPath)))
    : [];

  for (const tag of tags) {
    // Next.js 16 webhook Route Handlers use `{ expire: 0 }` for immediate cache invalidation.
    revalidateTag(tag, { expire: 0 });
  }
  for (const path of paths) {
    revalidatePath(path);
  }

  return NextResponse.json({
    paths,
    revalidated: true,
    tags,
  });
}
