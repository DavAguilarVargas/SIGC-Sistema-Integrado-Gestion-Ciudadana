import { createClient } from '@supabase/supabase-js';

const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'documentos-solicitudes';
let client;

function storageClient() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || ! key) {
    const error = new Error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY para el almacenamiento de documentos.');
    error.statusCode = 503;
    throw error;
  }
  client = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return client;
}

export function obtenerBucketDocumentos() { return bucket; }
export async function crearUrlSubida(path, contentType) {
  const { data, error } = await storageClient().storage.from(bucket).createSignedUploadUrl(path, { upsert: false });
  if (error) throw error;
  return { signedUrl: data.signedUrl, token: data.token, path: data.path, contentType };
}
export async function existeObjeto(path) {
  const slash = path.lastIndexOf('/');
  const folder = path.slice(0, slash);
  const filename = path.slice(slash + 1);
  const { data, error } = await storageClient().storage.from(bucket).list(folder, { search: filename, limit: 10 });
  if (error) throw error;
  return (data || []).some((item) => item.name === filename);
}
export async function crearUrlDescarga(path) {
  const { data, error } = await storageClient().storage.from(bucket).createSignedUrl(path, 60 * 5, { download: false });
  if (error) throw error;
  return data.signedUrl;
}
export async function eliminarObjeto(path) {
  const { error } = await storageClient().storage.from(bucket).remove([path]);
  if (error) console.error('No se pudo limpiar el archivo temporal:', error.message);
}
