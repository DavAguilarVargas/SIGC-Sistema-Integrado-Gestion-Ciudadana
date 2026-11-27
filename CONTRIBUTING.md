# Guía de colaboración y Git

Este documento establece el procedimiento común para trabajar en el repositorio SIGC sin sobrescribir cambios ni introducir incompatibilidades entre módulos.

## 1. Ramas del repositorio

- `main`: versión estable. No se utiliza para desarrollar funcionalidades.
- `develop`: rama de integración del equipo.
- `feature/<modulo>-<tarea>`: nuevas funcionalidades.
- `fix/<modulo>-<tarea>`: correcciones.
- `docs/<tarea>`: documentación.

Ejemplos:

- `feature/catalogo-tramites`
- `feature/solicitudes-registro`
- `feature/gestion-institucional`
- `feature/pagos`
- `fix/acceso-validacion`
- `docs/equipo-onboarding`

Las ramas de trabajo se crean desde `develop`.

## 2. Preparar el entorno de trabajo

Cada integrante debe clonar el repositorio compartido:

```powershell
git clone https://github.com/DavAguilarVargas/SIGC-Sistema-Integrado-Gestion-Ciudadana.git

cd SIGC-Sistema-Integrado-Gestion-Ciudadana
```

Verificar Node, npm y Git:

```powershell
node -v
npm -v
git --version
```

La versión de Node adoptada por el equipo es `26.13.1`, registrada en `.nvmrc`.

Instalar dependencias de la raíz, backend y frontend según las instrucciones del `README.md`, utilizando `npm ci`.

## 3. Crear una rama de trabajo

Antes de iniciar una tarea:

```powershell
git switch develop
git pull --ff-only origin develop
```

Crear una rama exclusiva:

```powershell
git switch -c feature/nombre-modulo-tarea
```

Si la rama ya existe, utilizar `git switch nombre-de-la-rama`; no intentar crearla nuevamente con `-c`.

No desarrollar directamente en `main` ni en `develop`.

## 4. Guardar y publicar los cambios

Antes del commit:

```powershell
git status --short
git diff --check
```

Agregar solamente los archivos relacionados con la tarea:

```powershell
git add ruta/archivo1 ruta/archivo2
git diff --cached --check
git diff --cached
```

Crear el commit:

```powershell
git commit -m "feat(modulo): describir el cambio"
```

Publicar la rama:

```powershell
git push -u origin feature/nombre-modulo-tarea
```

Crear un Pull Request en GitHub con:

- Base: `develop`.
- Compare: la rama de trabajo.
- Descripción del objetivo y alcance.
- Archivos y módulos modificados.
- Pruebas ejecutadas y sus resultados.
- Migraciones SQL, si corresponde.
- Capturas de pantalla cuando haya cambios visuales.

La integración a `develop` requiere revisión. No realizar push directo a `develop` ni a `main`.

No utilizar `git push --force` sobre ramas compartidas.

## 5. Convención de commits

Usar mensajes breves, específicos y consistentes:

- `feat(modulo): ...` — funcionalidad nueva.
- `fix(modulo): ...` — corrección.
- `refactor(modulo): ...` — reorganización sin cambiar el comportamiento esperado.
- `test(modulo): ...` — pruebas.
- `docs: ...` — documentación.
- `chore: ...` — mantenimiento y configuración.

Cada commit debe representar una unidad lógica revisable. Evitar mezclar cambios sin relación en un mismo commit.

## 6. Distribución de responsabilidades

La distribución inicial para los tres integrantes es:

### Integrante A — Acceso, arquitectura e integración

Responsable de:

- Módulo de Acceso y Autenticación.
- Sesiones, cookies, roles, contextos y permisos.
- Middleware de autenticación y autorización.
- Coordinación de contratos compartidos entre módulos.
- Revisión de cambios que afecten la arquitectura general.
- Integración de ramas y coordinación de migraciones de base de datos.

Las integraciones con SEGIP y Ciudadanía Digital requieren validación y autorización. No se debe afirmar que son reales por implementar un simulador.

### Integrante B — Trámites y Solicitudes

Responsable de:

- Catálogo de trámites.
- Consulta de requisitos y costos.
- Registro y presentación de solicitudes.
- Formularios y validaciones del ciudadano.
- Adjuntos y documentos.
- Seguimiento e historial de solicitudes.

Debe coordinar con el integrante C los estados, observaciones y transiciones que utiliza la gestión institucional.

### Integrante C — Pagos y Atención/Supervisión

Responsable de:

- Órdenes e intentos de pago.
- Registro y consulta de estados de pago.
- Bandejas de solicitudes institucionales.
- Asignación y reasignación manual.
- Revisión documental y observaciones.
- Supervisión y controles de gestión.
- Notificaciones relacionadas con estos procesos.

La confirmación de pagos debe provenir del resultado verificado del servicio o adaptador de pago, no de una declaración del frontend.

### Responsabilidades compartidas

Administración, Auditoría, contratos entre módulos, pruebas integrales y decisiones que modifiquen el modelo de datos deben coordinarse.

El responsable de integración revisará los cambios que afecten la estructura compartida del proyecto. La distribución organizativa no modifica los cinco módulos funcionales definidos en el documento rector.

## 7. Límites para trabajar en paralelo

Los siguientes archivos o componentes tienen impacto transversal y requieren coordinación antes de modificarse:

- `backend/src/app.js`
- `frontend/src/App.jsx`
- `frontend/src/api/http.js`
- `frontend/src/layouts/`
- Estilos globales.
- Configuración común del backend y frontend.
- Contratos de API compartidos.
- Migraciones SQL y modelo relacional.

Cada módulo debe conservar la separación del backend:

`routes → controller → service → repository`

Las integraciones externas deben aislarse mediante adaptadores para evitar acoplar la lógica de negocio a un proveedor.

No duplicar reglas de negocio en React. Las validaciones de autorización, permisos y transiciones de estado se deben ejecutar en el backend.

No presentar cambios simulados en estado local como operaciones persistidas en PostgreSQL.

## 8. Base de datos y migraciones

Las migraciones SQL se mantienen en `supabase/migrations/`.

Crear una nueva migración con:

```powershell
npx supabase migration new descripcion_del_cambio
```

Reglas obligatorias:

1. No modificar ni renombrar migraciones que ya fueron aplicadas.
2. Crear una migración incremental para cada cambio estructural.
3. Informar las nuevas columnas, restricciones, índices y dependencias.
4. Revisar las relaciones con el modelo de datos y los demás módulos.
5. No aplicar migraciones en la instancia remota compartida sin aprobación del responsable.
6. No ejecutar `db reset` sobre la base compartida.
7. Mantener los datos de demostración identificados como tales.

El responsable de integración de base de datos revisa y coordina la aplicación de cambios remotos.

Cada desarrollador debe trabajar con acceso autorizado. No compartir contraseñas personales ni publicar cadenas de conexión.

## 9. Seguridad y archivos locales

- No subir `.env`, contraseñas, tokens, claves privadas ni credenciales de Supabase.
- Mantener los `.env.example` libres de secretos.
- No subir `node_modules`, `dist`, cachés, logs ni archivos temporales.
- No utilizar datos personales reales de ciudadanos en las pruebas.
- No almacenar contraseñas ni tokens de sesión en el frontend.
- No confiar en el perfil o rol enviado por React; el backend debe determinar los contextos autorizados.
- No confiar en botones ocultos como mecanismo de autorización.
- Utilizar consultas SQL parametrizadas.
- Mantener la verificación TLS de PostgreSQL.
- No introducir secretos en variables `VITE_*`.
- No confirmar pagos ni verificaciones de identidad sin respuesta validada del servicio correspondiente.

## 10. Pruebas antes de solicitar integración

### Frontend

Desde `frontend/`:

```powershell
npm run lint
npm run build
```

### Backend

Desde `backend/`, comprobar la sintaxis de cada archivo JavaScript modificado:

```powershell
node --check src/ruta/archivo-modificado.js
```

Ejecutar también las pruebas de servicio, repositorio o API que correspondan a la tarea.

Los `package.json` actuales no definen un comando general `npm test`. No asumir que existe: utilizar las pruebas disponibles para el módulo y documentar cómo se ejecutaron.

### Revisión general

Antes del Pull Request:

```powershell
git status --short
git diff --check
```

Verificar:

- Contrato de los endpoints.
- Validación de datos.
- Autorización por contexto y permiso.
- Persistencia en PostgreSQL cuando corresponda.
- Trazabilidad de las operaciones.
- Compatibilidad con los otros módulos.
- Ausencia de secretos y archivos locales.

## 11. Dependencias

No modificar manualmente `package-lock.json`.

Para incorporar una dependencia, coordinar primero su necesidad y ejecutar el comando de instalación en la carpeta correspondiente:

- Raíz: herramientas del proyecto, como Supabase CLI.
- `backend/`: dependencias del servidor.
- `frontend/`: dependencias de React.

Incluir en el commit los cambios correspondientes a `package.json` y `package-lock.json`.

Para instalaciones normales utilizar `npm ci`.

Evitar actualizaciones masivas de dependencias durante el desarrollo de una funcionalidad.

## 12. Criterio de integración

Una rama se integra cuando:

- El alcance está claro.
- La implementación respeta la arquitectura.
- Las pruebas pertinentes se ejecutaron.
- No se introducen secretos.
- Las migraciones están revisadas.
- Los cambios no rompen las funcionalidades existentes.
- El Pull Request fue revisado y aprobado.

`develop` es la rama de integración. `main` recibe únicamente versiones estables que hayan pasado la validación del equipo.