import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BUCKET = "mayne-file-repository";
const admin = createClient(URL, SERVICE_ROLE, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const allowedOrigin = (origin: string | null) => !origin
  || origin === "https://mayneleadership.com"
  || origin === "https://www.mayneleadership.com"
  || /^https:\/\/mayne-leadership37-[a-z0-9-]+\.vercel\.app$/i.test(origin);

function headers(origin: string | null) {
  return {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin && allowedOrigin(origin) ? origin : "https://www.mayneleadership.com",
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const reply = (origin: string | null, data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: headers(origin) });
const isUUID = (value: unknown) => typeof value === "string"
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const isOwnerPath = (userId: string, path: unknown) =>
  typeof path === "string"
  && path.startsWith(userId + "/")
  && path.length < 800
  && new RegExp("^" + userId + "/[0-9a-f-]{36}\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+$", "i").test(path);
function encode(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const n of bytes) binary += String.fromCharCode(n);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function decode(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, x => x.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}
async function ensurePrivateBucket() {
  const { data, error } = await admin.storage.getBucket(BUCKET);
  if (data) {
    if (data.public) throw new Error("Repository storage must be private.");
    return;
  }
  // A missing bucket can be provisioned through the Storage API without
  // applying SQL or granting browsers access to management credentials.
  const { error: created } = await admin.storage.createBucket(BUCKET, {
    public: false,
    allowedMimeTypes: undefined,
    fileSizeLimit: undefined,
  });
  if (created && !/already exists|duplicate/i.test(created.message)) throw new Error("Could not initialize private file storage.");
  const { data: check, error: checkError } = await admin.storage.getBucket(BUCKET);
  if (checkError || !check || check.public) throw new Error("Private file storage could not be verified.");
}
async function fileList(userId: string) {
  const result: unknown[] = [];
  for (let offset = 0; offset < 1000; offset += 100) {
    const { data, error } = await admin.storage.from(BUCKET).list(userId, {
      limit: 100, offset, sortBy: { column: "created_at", order: "desc" },
    });
    if (error) throw error;
    if (!data) break;
    for (const f of data) {
      if (f.id === null || typeof f.name !== "string") continue;
      const parsed = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/i.exec(f.name);
      if (!parsed || !isUUID(parsed[1])) continue;
      try {
        result.push({
          id: parsed[1],
          storage_path: userId + "/" + f.name,
          file_name: decode(parsed[3]),
          folder_name: decode(parsed[2]),
          size_bytes: Number(f.metadata?.size || 0),
          mime_type: String(f.metadata?.mimetype || "application/octet-stream"),
          created_at: f.created_at,
        });
      } catch { /* Ignore unexpected object names belonging to other apps. */ }
    }
    if (data.length < 100) break;
  }
  return result;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (!allowedOrigin(origin)) return reply(origin, { error: "Origin not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
  if (req.method !== "POST") return reply(origin, { error: "Method not allowed." }, 405);
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return reply(origin, { error: "Sign in first." }, 401);
  try {
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const user = userData.user;
    if (userError || !user || !user.email_confirmed_at || user.is_anonymous)
      return reply(origin, { error: "Valid instructor sign-in required." }, 401);
    const { data: instructor, error: instructorError } = await admin.from("ml360_admins")
      .select("user_id").eq("user_id", user.id).maybeSingle();
    if (instructorError) return reply(origin, { error: "Could not verify instructor permissions." }, 503);
    if (!instructor) return reply(origin, { error: "Instructor repository access required." }, 403);
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return reply(origin, { error: "Invalid request." }, 400); }
    if (!body || typeof body !== "object" || typeof body.action !== "string") return reply(origin, { error: "Invalid request." }, 400);
    const action = body.action;
    if (!["list", "upload-permission", "download", "delete"].includes(action))
      return reply(origin, { error: "Unknown action." }, 400);
    await ensurePrivateBucket();
    if (action === "list") {
      return reply(origin, { files: await fileList(user.id) });
    }
    if (action === "upload-permission") {
      const name = body.name;
      const folder = body.folder;
      const size = body.size;
      if (typeof name !== "string" || !name.trim() || name.length > 180 || /[\u0000-\u001f\u007f]/.test(name)
        || typeof folder !== "string" || !folder.trim() || folder.length > 60
        || /[\u0000-\u001f\u007f]/.test(folder)
        || typeof size !== "number" || !Number.isSafeInteger(size) || size < 0 || size > 5 * 1024 ** 3)
        return reply(origin, { error: "Invalid filename, folder, or file size." }, 400);
      const id = crypto.randomUUID();
      const path = user.id + "/" + id + "." + encode(folder.trim()) + "." + encode(name);
      if (path.length >= 800) return reply(origin, { error: "Filename and folder combination is too long." }, 400);
      const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data?.token) return reply(origin, { error: "Unable to authorize upload. Check the storage limit." }, 503);
      return reply(origin, { path, token: data.token, bucket: BUCKET });
    }
    if (!isOwnerPath(user.id, body.path)) return reply(origin, { error: "File does not belong to this account." }, 403);
    if (action === "download") {
      const { data, error } = await admin.storage.from(BUCKET)
        .createSignedUrl(body.path as string, 90, { download: true });
      if (error || !data?.signedUrl) return reply(origin, { error: "File not available." }, 404);
      return reply(origin, { url: data.signedUrl });
    }
    const { error } = await admin.storage.from(BUCKET).remove([body.path as string]);
    if (error) return reply(origin, { error: "Could not remove file." }, 503);
    return reply(origin, { deleted: true });
  } catch (error) {
    console.error("File repository operation failed", String(error));
    return reply(origin, { error: "File repository is temporarily unavailable. Check storage configuration." }, 503);
  }
});
