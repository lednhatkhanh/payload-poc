import crypto from 'node:crypto';
import http from 'node:http';

function computeCrc32cBase64(data: Buffer): string {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0x82f63b78 : crc >>> 1;
    }
  }
  const out = Buffer.alloc(4);
  out.writeInt32BE((crc ^ 0xffffffff) | 0);
  return out.toString('base64');
}

function computeMd5Base64(data: Buffer): string {
  return crypto.createHash('md5').update(data).digest('base64');
}

export type StoredGcsObject = {
  bucket: string;
  contentType: string;
  data: Buffer;
  name: string;
};

export type GcsStubServer = {
  close: () => Promise<void>;
  deletedKeys: string[];
  endpoint: string;
  objects: Map<string, StoredGcsObject>;
};

function parseMultipartUpload(
  body: Buffer,
  contentTypeHeader: string,
): { contentType: string; data: Buffer; name?: string } {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentTypeHeader);
  const boundary = boundaryMatch?.[1] ?? boundaryMatch?.[2];
  if (!boundary) {
    return { contentType: contentTypeHeader || 'application/octet-stream', data: body };
  }

  const boundaryBuffer = Buffer.from(`--${boundary}`);
  const parts: Buffer[] = [];
  let searchFrom = 0;

  while (searchFrom < body.length) {
    const start = body.indexOf(boundaryBuffer, searchFrom);
    if (start === -1) {
      break;
    }
    const afterBoundary = start + boundaryBuffer.length;
    if (body.subarray(afterBoundary, afterBoundary + 2).equals(Buffer.from('--'))) {
      break;
    }
    const next = body.indexOf(boundaryBuffer, afterBoundary);
    if (next === -1) {
      break;
    }
    // Trim leading CRLF and trailing CRLF
    let part = body.subarray(afterBoundary, next);
    if (part.subarray(0, 2).equals(Buffer.from('\r\n'))) {
      part = part.subarray(2);
    }
    if (part.subarray(part.length - 2).equals(Buffer.from('\r\n'))) {
      part = part.subarray(0, part.length - 2);
    }
    parts.push(part);
    searchFrom = next;
  }

  let metadataName: string | undefined;
  let metadataContentType: string | undefined;
  let fileData = body;
  let fileContentType = 'application/octet-stream';

  for (const part of parts) {
    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd === -1) {
      continue;
    }
    const rawHeaders = part.subarray(0, headerEnd).toString('utf8');
    const content = part.subarray(headerEnd + 4);
    const ctMatch = /^content-type:\s*(.+)$/im.exec(rawHeaders);
    const partContentType = ctMatch?.[1]?.trim() ?? 'application/octet-stream';

    if (partContentType.startsWith('application/json')) {
      try {
        const parsed = JSON.parse(content.toString('utf8')) as {
          contentType?: string;
          name?: string;
        };
        metadataName = parsed.name;
        metadataContentType = parsed.contentType;
      } catch {
        // Ignore malformed metadata part
      }
    } else {
      fileData = content;
      fileContentType = metadataContentType ?? partContentType;
    }
  }

  return {
    contentType: metadataContentType ?? fileContentType,
    data: fileData,
    name: metadataName,
  };
}

function readRequestBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/**
 * Starts an in-process HTTP stub implementing the Google Cloud Storage JSON API endpoints
 * used by `@google-cloud/storage` (`upload/storage/v1`, `storage/v1`, and public GET).
 */
export async function startGcsStubServer(): Promise<GcsStubServer> {
  const objects = new Map<string, StoredGcsObject>();
  const deletedKeys: string[] = [];
  const resumableSessions = new Map<
    string,
    { bucket: string; contentType: string; name: string }
  >();
  let sessionCounter = 0;
  let serverEndpoint = '';

  const handleRequest = async (
    req: http.IncomingMessage,
    res: http.ServerResponse,
  ): Promise<void> => {
    try {
      const requestUrl = new URL(req.url ?? '/', serverEndpoint || 'http://127.0.0.1');
      const pathname = requestUrl.pathname;
      const method = req.method ?? 'GET';

      // Resumable upload chunk PUT
      if (method === 'PUT' && pathname.startsWith('/upload/storage/v1/b/')) {
        const uploadId = requestUrl.searchParams.get('upload_id') ?? '';
        const session = resumableSessions.get(uploadId);
        const body = await readRequestBody(req);
        if (!session) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { code: 404, message: 'Upload session not found' } }));
          return;
        }
        const key = `${session.bucket}/${session.name}`;
        objects.set(key, {
          bucket: session.bucket,
          contentType: session.contentType,
          data: body,
          name: session.name,
        });
        resumableSessions.delete(uploadId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            bucket: session.bucket,
            contentType: session.contentType,
            crc32c: computeCrc32cBase64(body),
            md5Hash: computeMd5Base64(body),
            name: session.name,
            size: String(body.length),
          }),
        );
        return;
      }

      // Upload endpoint: POST /upload/storage/v1/b/:bucket/o
      const uploadMatch = /^\/upload\/storage\/v1\/b\/([^/]+)\/o$/.exec(pathname);
      if (method === 'POST' && uploadMatch) {
        const bucket = decodeURIComponent(uploadMatch[1] ?? '');
        const uploadType = requestUrl.searchParams.get('uploadType');
        const body = await readRequestBody(req);

        if (uploadType === 'resumable') {
          let name = requestUrl.searchParams.get('name') ?? '';
          const uploadContentType = req.headers['x-upload-content-type'];
          let contentType =
            typeof uploadContentType === 'string' && uploadContentType
              ? uploadContentType
              : 'application/octet-stream';
          if (body.length > 0) {
            try {
              const meta = JSON.parse(body.toString('utf8')) as {
                contentType?: string;
                name?: string;
              };
              name = meta.name ?? name;
              contentType = meta.contentType ?? contentType;
            } catch {
              // Ignore non-JSON body
            }
          }
          sessionCounter += 1;
          const uploadId = `stub-upload-${sessionCounter}`;
          resumableSessions.set(uploadId, { bucket, contentType, name });
          res.writeHead(200, {
            'Content-Type': 'application/json',
            Location: `${serverEndpoint}/upload/storage/v1/b/${encodeURIComponent(bucket)}/o?upload_id=${uploadId}`,
          });
          res.end('{}');
          return;
        }

        const parsed = parseMultipartUpload(body, req.headers['content-type'] ?? '');
        const name = requestUrl.searchParams.get('name') ?? parsed.name ?? '';
        const key = `${bucket}/${name}`;
        objects.set(key, {
          bucket,
          contentType: parsed.contentType,
          data: parsed.data,
          name,
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            bucket,
            contentType: parsed.contentType,
            crc32c: computeCrc32cBase64(parsed.data),
            md5Hash: computeMd5Base64(parsed.data),
            name,
            size: String(parsed.data.length),
          }),
        );
        return;
      }

      // Delete or metadata GET: /storage/v1/b/:bucket/o/:object (or /b/:bucket/o/:object)
      const objectApiMatch = /^(?:\/storage\/v1)?\/b\/([^/]+)\/o\/(.+)$/.exec(pathname);
      if (objectApiMatch) {
        const bucket = decodeURIComponent(objectApiMatch[1] ?? '');
        const name = decodeURIComponent(objectApiMatch[2] ?? '');
        const key = `${bucket}/${name}`;

        if (method === 'DELETE') {
          objects.delete(key);
          deletedKeys.push(key);
          res.writeHead(204);
          res.end();
          return;
        }

        if (method === 'GET') {
          const item = objects.get(key);
          if (!item) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: { code: 404, message: 'Not Found' } }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              bucket: item.bucket,
              contentType: item.contentType,
              etag: `"stub-${item.data.length}"`,
              name: item.name,
              size: String(item.data.length),
            }),
          );
          return;
        }
      }

      // Public object GET: /:bucket/:object
      const publicMatch = /^\/([^/]+)\/(.+)$/.exec(pathname);
      if (method === 'GET' && publicMatch) {
        const bucket = decodeURIComponent(publicMatch[1] ?? '');
        const name = decodeURIComponent(publicMatch[2] ?? '');
        const item = objects.get(`${bucket}/${name}`);
        if (!item) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        res.writeHead(200, { 'Content-Type': item.contentType });
        res.end(item.data);
        return;
      }

      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 404, message: `Unhandled ${method} ${pathname}` } }));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: String(error) } }));
    }
  };

  const server = http.createServer((req, res) => {
    void handleRequest(req, res);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind GCS stub server');
  }
  serverEndpoint = `http://127.0.0.1:${address.port}`;

  return {
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      }),
    deletedKeys,
    endpoint: serverEndpoint,
    objects,
  };
}
