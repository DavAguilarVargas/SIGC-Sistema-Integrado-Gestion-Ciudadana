# Guía de colaboración y Git

## Ramas

- `main`: versión estable que se puede presentar o desplegar.
- `develop`: rama de integración del equipo.
- `feature/<modulo>-<tarea>`: trabajo nuevo, creado desde `develop`.
- `fix/<modulo>-<tarea>`: correcciones puntuales.

Ejemplos:

```powershell
git switch develop
git pull origin develop
git switch -c feature/solicitudes-consulta
```

Al terminar una tarea:

```powershell
git status --short
git diff --check
git add <archivos-de-la-tarea>
git diff --cached --check
git diff --cached
git commit -m "feat(solicitudes): add request listing"
git push -u origin feature/solicitudes-consulta
```

La rama de funcionalidad se integra a `develop` mediante Pull Request o revisión equivalente. No trabajar directamente sobre `main`.

## Convención de commits

Usar mensajes breves y específicos:

- `feat(modulo): ...` — funcionalidad nueva.
- `fix(modulo): ...` — corrección.
- `refactor(modulo): ...` — reorganización sin cambiar comportamiento.
- `test(modulo): ...` — pruebas.
- `docs: ...` — documentación.
- `chore: ...` — configuración y mantenimiento.

Un commit debe representar una unidad lógica revisable. Evitar commits que mezclen estilos, SQL, backend y pantallas sin relación.

## Límites para trabajar en paralelo

1. Cada integrante trabaja en su rama y en los archivos del módulo asignado.
2. `backend/src/app.js`, la configuración común, los contratos compartidos, `InstitutionalLayout` y los estilos globales son archivos de integración. Su modificación debe coordinarse para evitar conflictos.
3. Las migraciones SQL y cambios del modelo relacional tienen un responsable de integración. Comunicar las nuevas columnas, restricciones y dependencias antes de consumirlas desde otro módulo.
4. No modificar ni renombrar una migración ya aplicada en Supabase. Añadir una nueva migración con marca temporal.
5. Cada módulo debe conservar la separación `routes → controller → service → repository`; las interfaces externas deben aislarse mediante adaptadores.
6. No crear lógica de negocio duplicada en React. Las reglas, permisos y transiciones de estado se validan en el backend.
7. No simular persistencia con estado local y presentarla como operación guardada en la base de datos.

## Reparto sugerido para tres integrantes

- **Integrante A:** Acceso y Autenticación; middleware de sesión, roles y permisos; simuladores SEGIP y Ciudadanía Digital.
- **Integrante B:** Trámites y Solicitudes; catálogo, registro, documentos, seguimiento e historial.
- **Integrante C:** Pagos y Atención/Supervisión; órdenes, intentos de pago, bandejas, asignaciones manuales, controles y notificaciones.

Administración y Auditoría, migraciones compartidas, integración de rutas y estilos globales deben planificarse en conjunto y tener una persona responsable de integrar los cambios. El reparto es organizativo, no modifica la estructura funcional de cinco módulos del informe.

## Seguridad y archivos locales

- No subir `.env`, contraseñas, tokens, claves privadas ni credenciales de Supabase.
- No subir `node_modules`, `dist`, cachés, reportes de cobertura ni archivos temporales.
- Mantener `.env.example` sin valores secretos.
- No usar información personal real en datos de demostración.
- No ejecutar seeds ni migraciones sobre una base compartida sin revisión y coordinación.

## Revisión antes de integrar

- `npm run lint` y `npm run build` en `frontend`.
- `node --check` para los archivos JavaScript del backend.
- Pruebas de servicio/repositorio que correspondan.
- Verificar contrato API, validaciones, permisos y trazabilidad.
- Revisar que el cambio no rompa los otros perfiles ni el portal ciudadano.

## Configurar el remoto del equipo

El archivo ZIP recibido no contenía un remoto `origin`, por lo que no se inventa una URL de GitHub. Una vez creado el repositorio remoto compartido, el responsable de integración configura la URL real:

```powershell
git remote add origin <URL_DEL_REPOSITORIO_COMPARTIDO>
git push -u origin main
git push -u origin develop
```

Cada integrante debe clonar ese repositorio compartido y publicar únicamente sus ramas de trabajo.
