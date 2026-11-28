-- Bucket privado para documentos adjuntos a solicitudes ciudadanas.
-- Las operaciones de carga/descarga se autorizan desde el backend con service role
-- y URLs firmadas de corta duración; no se habilita acceso público.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documentos-solicitudes',
  'documentos-solicitudes',
  FALSE,
  5242880,
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
