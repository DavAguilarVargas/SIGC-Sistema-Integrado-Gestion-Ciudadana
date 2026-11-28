# Backend de solicitudes, documentos y seguimiento ciudadano

## Archivos nuevos

- `backend/src/modules/tramites-solicitudes/solicitudes/solicitudes.storage.js`: cliente de Supabase Storage; crea URLs firmadas de subida y descarga y verifica objetos.
- `supabase/migrations/20261127100000_create_private_documents_bucket.sql`: crea/configura el bucket privado `documentos-solicitudes` con límite de 5 MB y MIME PDF/JPG/PNG.

## Archivos modificados

- `backend/src/modules/tramites-solicitudes/solicitudes/solicitudes.routes.js`: rutas para preparar y confirmar cargas y obtener URL de documento.
- `backend/src/modules/tramites-solicitudes/solicitudes/solicitudes.controller.js`: controladores de esas rutas.
- `backend/src/modules/tramites-solicitudes/solicitudes/solicitudes.service.js`: validación de propiedad de la solicitud, tipo/tamaño, requisito asociado y URLs firmadas.
- `backend/src/modules/tramites-solicitudes/solicitudes/solicitudes.repository.js`: verifica pertenencia, registra metadatos y obtiene documentos; incluye `id_historial`.
- `backend/.env.example`: variables para Supabase Storage.
- `frontend/src/modules/ciudadano/ciudadano.api.js`: flujo de URL firmada -> carga del archivo -> confirmación del registro.
- `frontend/src/modules/ciudadano/SeguimientoPage.jsx`: enlace de consulta del documento adjunto.

## Configuración necesaria

1. Ejecutar la migración `20261127100000_create_private_documents_bucket.sql` en el proyecto Supabase (por CLI o SQL Editor).
2. En `backend/.env`, añadir:

   ```env
   SUPABASE_URL=https://TU-PROYECTO.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=TU_SERVICE_ROLE_KEY
   SUPABASE_STORAGE_BUCKET=documentos-solicitudes
   ```

3. Mantener `SUPABASE_SERVICE_ROLE_KEY` exclusivamente en el backend. No agregarla a variables `VITE_*`, al frontend, ni al repositorio.
4. Mantener las variables PostgreSQL ya existentes en `backend/.env`.
5. Reiniciar el backend.

## Endpoints añadidos

- `POST /api/solicitudes/:idSolicitud/documentos/upload-url`: valida al ciudadano y genera URL firmada para subir.
- `POST /api/solicitudes/:idSolicitud/documentos/confirmar`: confirma que el objeto existe y guarda sus metadatos en `documento`.
- `GET /api/solicitudes/:idSolicitud/documentos/:idDocumento/url`: entrega una URL temporal de descarga, solo si el documento pertenece a una solicitud del ciudadano autenticado.

El detalle `GET /api/solicitudes/:idSolicitud` devuelve documentos con `url_descarga` temporal e historial con `id_historial`, `estado_anterior`, `estado_nuevo`, `observacion` y `fecha_operacion`.

## Seguridad y límites

- Bucket privado; no se usa URL pública.
- Las URLs firmadas tienen vigencia corta (5 minutos para descarga).
- El backend verifica que la solicitud pertenezca al ciudadano autenticado.
- Los requisitos adjuntos deben pertenecer al trámite de la solicitud.
- Se aceptan PDF, JPG/JPEG y PNG hasta 5 MB por archivo.
- El estado y el historial se consultan desde PostgreSQL; este módulo no agrega una pantalla de operador para cambiar estados.

## Verificación

Los archivos JavaScript del backend pasan `node --check` y los archivos JS/JSX modificados del frontend pasan análisis sintáctico Babel. No se pudo completar `vite build` en el entorno de trabajo porque faltan los binarios nativos opcionales de Rolldown en `node_modules`. Tampoco se ejecutó una prueba integrada contra tu proyecto Supabase/DB: requiere las credenciales y migración de tu entorno.
