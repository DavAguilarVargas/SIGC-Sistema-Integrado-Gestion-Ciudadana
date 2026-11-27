# SIGC — Sistema Integrado de Gestión Ciudadana

Prototipo académico orientado a centralizar el acceso y seguimiento de trámites de instituciones públicas, manteniendo las competencias legales y los sistemas internos de cada institución.

## 1. Documento rector

La línea base funcional y técnica es el **Informe SIGC, versión 1.3, de 23 de noviembre de 2026**, disponible en:

`docs/referencia/Informe_SIGC_v1.3_2026-11-23.pdf`

Antes de implementar o modificar una funcionalidad, revisar su relación con los requerimientos funcionales (RF), no funcionales (RNF), reglas de negocio (RN), casos de uso, diagramas y modelo de datos.

Las decisiones de implementación y las discrepancias detectadas se documentan en:

`docs/BASELINE_IMPLEMENTACION.md`

## 2. Arquitectura y tecnologías

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React 19 + Vite 8 | Interfaz web |
| Backend | Node.js 26 + Express 5 | API REST y reglas de negocio |
| Persistencia | PostgreSQL administrado mediante Supabase | Datos del sistema |
| Acceso a PostgreSQL | `pg` | Consultas desde el backend |
| Cliente HTTP | Axios | Comunicación del frontend con la API |
| Autenticación | Sesiones de servidor y cookies HttpOnly | Identificación y autorización |
| Almacenamiento de documentos | Supabase Storage | Almacenamiento privado previsto para documentos |
| Control de versiones | Git + GitHub | Colaboración e integración |
| Despliegue previsto | Vercel + Render | Frontend y backend |

La CLI de Supabase está declarada como dependencia de desarrollo en el proyecto raíz.

### Estructura principal

- `backend/`: API Express, configuración, módulos, middleware y acceso a PostgreSQL.
- `frontend/`: aplicación React, componentes, módulos y estilos.
- `supabase/migrations/`: migraciones SQL versionadas.
- `supabase/seed.sql`: datos de demostración.
- `docs/`: documentación académica y decisiones de implementación.

La organización funcional del SIGC comprende cinco módulos:

1. Acceso y Autenticación.
2. Trámites y Solicitudes.
3. Pagos.
4. Atención y Supervisión Institucional.
5. Administración y Auditoría.

## 3. Requisitos para desarrollo local

- Node.js **26.13.1**, versión fijada en `.nvmrc`.
- npm compatible con la versión de Node.js instalada.
- Git para Windows.
- Acceso autorizado a una instancia PostgreSQL/Supabase para las pruebas que requieren base de datos.
- Visual Studio Code u otro editor compatible con JavaScript y SQL.

Docker Desktop se recomienda para quienes preparen una instancia local de Supabase. No es obligatorio para trabajar únicamente en el frontend o ejecutar tareas que no requieran la base de datos.

Verificar el entorno:

```powershell
node -v
npm -v
git --version
```

La versión de Node esperada es `v26.13.1`.

## 4. Obtener el proyecto e instalar dependencias

Clonar el repositorio:

```powershell
git clone https://github.com/DavAguilarVargas/SIGC-Sistema-Integrado-Gestion-Ciudadana.git

cd SIGC-Sistema-Integrado-Gestion-Ciudadana
```

Instalar las dependencias de la raíz:

```powershell
npm ci
```

Esta instalación incluye la CLI de Supabase declarada en el proyecto raíz. Comprobarla con:

```powershell
npx supabase --version
```

Instalar las dependencias del backend:

```powershell
cd backend
npm ci
```

Crear la configuración local, si todavía no existe:

```powershell
if (-not (Test-Path .env)) {
    Copy-Item .env.example .env
}
```

Volver a la raíz e instalar las dependencias del frontend:

```powershell
cd ..
cd frontend
npm ci
```

No es necesario crear un archivo `frontend/.env` para la configuración actual del servidor de desarrollo: Axios utiliza la ruta relativa `/api` y Vite aplica el proxy definido en `vite.config.js`.

La variable `VITE_API_URL` presente en la plantilla del frontend no es consumida por el cliente HTTP actual. No utilizarla como si configurara el destino de Axios.

## 5. Configurar el backend

Editar localmente `backend/.env` y completar las variables necesarias:

```dotenv
PORT=3000
FRONTEND_ORIGIN=http://localhost:5173

DB_HOST=
DB_PORT=
DB_NAME=
DB_USER=
DB_PASSWORD=
```

Los valores de conexión deben ser proporcionados mediante un mecanismo autorizado. No copiar credenciales de otra persona ni subir el archivo `.env` al repositorio.

El backend necesita estas variables para establecer la conexión PostgreSQL. Además, utiliza el certificado raíz ubicado en:

`backend/certs/supabase-root.crt`

La configuración actual verifica el certificado TLS (`rejectUnauthorized: true`). No desactivar esa validación para resolver problemas de conexión.

## 6. Ejecutar el sistema localmente

Abrir dos terminales desde la raíz del repositorio.

**Terminal 1 — Backend:**

```powershell
cd backend
npm run dev
```

El servidor debe utilizar el puerto configurado en `PORT`, que en el entorno local previsto es `3000`.

**Terminal 2 — Frontend:**

```powershell
cd frontend
npm run dev
```

Abrir la dirección local que indique Vite, normalmente:

`http://localhost:5173`

La configuración de `frontend/vite.config.js` redirige las solicitudes `/api` al backend local en `http://localhost:3000`.

Para comprobar los servicios, existen las rutas:

- `GET /api/health`
- `GET /api/health/db`

La segunda requiere que PostgreSQL esté correctamente configurado y disponible.

## 7. Comunicación frontend-backend

El cliente HTTP centralizado está en:

`frontend/src/api/http.js`

Actualmente utiliza:

- `baseURL: "/api"`
- `withCredentials: true`
- Tiempo de espera de 10 segundos.

En desarrollo, Vite redirige `/api` a Express.

En el despliegue previsto, `frontend/vercel.mjs` genera la reescritura hacia el backend. En Vercel se debe configurar la variable:

`SIGC_BACKEND_URL`

Su valor debe ser únicamente el origen HTTPS del backend, sin credenciales, rutas, parámetros ni fragmentos.

Ejemplo de formato:

`https://dominio-backend.example`

No colocar claves privadas, contraseñas ni secretos en variables `VITE_*`: esas variables pueden quedar expuestas en el navegador.

## 8. Estado actual de implementación

El estado debe interpretarse distinguiendo la API backend de las pantallas frontend.

### Implementado o disponible en el backend

- Estructura inicial de la API Express y conexión con PostgreSQL.
- Consulta del catálogo de instituciones mediante `GET /api/catalogo/instituciones`.
- Módulo de Acceso y Autenticación con login, sesiones, cierre de sesión y selección de contexto.
- Cookies de sesión HttpOnly y almacenamiento del hash del token de sesión.
- Validación de roles, contextos institucionales y permisos en el servidor.
- Middleware de validación de sesión, origen y autorización por permiso.

Se han realizado pruebas de integración de sesiones para el ciudadano y el funcionario. También se comprobó el rechazo HTTP 403 al intentar seleccionar la asignación de otro usuario. La prueba positiva final de selección del contexto propio del supervisor aún debe completarse.

### Interfaz frontend existente

- Catálogo público con interfaz.
- Pantalla de acceso institucional de demostración.
- Layout institucional de demostración.

**Importante:** `LoginPage.jsx` todavía no consume la API real de autenticación. La pantalla permite seleccionar un perfil de demostración y no valida credenciales. `App.jsx` cambia de vista mediante estado local. Por tanto, la interfaz institucional todavía no debe considerarse protegida por el mecanismo real de sesiones.

### Pendiente de integración o desarrollo

- Integrar el login React con `POST /api/acceso/login`.
- Consultar la sesión mediante `GET /api/acceso/sesion`.
- Implementar la selección visual de contextos.
- Conectar el cierre de sesión con `POST /api/acceso/logout`.
- Implementar los flujos completos de Trámites y Solicitudes.
- Implementar los procesos de Pagos y su confirmación.
- Completar Atención y Supervisión Institucional.
- Implementar Administración y Auditoría.
- Completar las pruebas integrales y el despliegue.

Las integraciones con Ciudadanía Digital, SEGIP y pasarelas de pago no deben presentarse como conexiones reales mientras no exista autorización, acceso técnico y validación de funcionamiento. Los simuladores deben identificarse expresamente como tales.

## 9. Base de datos y migraciones

Las migraciones del proyecto se encuentran en:

`supabase/migrations/`

Migraciones existentes:

- `20261125050000_initial_schema.sql`
- `20261126190000_seed_roles_permissions.sql`
- `20261126200000_create_user_sessions.sql`

Los datos de demostración están en `supabase/seed.sql`.

Para crear una nueva migración:

```powershell
npx supabase migration new descripcion_del_cambio
```

No editar una migración que ya fue aplicada en un entorno compartido. Crear una nueva migración incremental.

Antes de aplicar cambios sobre la instancia remota, revisar el SQL, el historial de migraciones y el impacto en los demás módulos. La aplicación de migraciones remotas corresponde al responsable de integración de base de datos.

No ejecutar `db reset` sobre la instancia compartida.

Consultar `CONTRIBUTING.md` para el procedimiento de colaboración y revisión de cambios SQL.

## 10. Colaboración

La estrategia de ramas es:

- `main`: versión estable.
- `develop`: integración del equipo.
- `feature/*`: nuevas funcionalidades.
- `fix/*`: correcciones.
- `docs/*`: documentación.

Toda funcionalidad debe desarrollarse en una rama independiente y proponerse mediante Pull Request hacia `develop`.

Consultar `CONTRIBUTING.md` para las responsabilidades, convenciones de commits, pruebas y reglas de seguridad.

## 11. Seguridad básica del repositorio

- No subir archivos `.env`, contraseñas, tokens, claves privadas ni credenciales.
- No almacenar secretos en el frontend.
- No utilizar datos personales reales en las pruebas.
- Validar los permisos y las reglas de negocio en el backend.
- Utilizar consultas SQL parametrizadas.
- No dar por confirmado un pago por una respuesta del frontend.
- No ejecutar migraciones ni seeds en una base compartida sin revisión.
- No presentar simulaciones como integraciones reales.