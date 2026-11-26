-- ============================================================
-- SIGC - CATALOGO INICIAL DE ROLES Y PERMISOS
-- Informe rector: SIGC v1.3
-- Migracion incremental; no modifica el esquema existente.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. ROLES DEL SISTEMA
-- ------------------------------------------------------------

INSERT INTO rol (nombre, descripcion)
VALUES
(
    'CIUDADANO',
    'Consulta y gestiona sus propios tramites y datos personales.'
),
(
    'FUNCIONARIO_INSTITUCIONAL',
    'Atiende solicitudes dentro de su institucion, unidad y asignaciones.'
),
(
    'SUPERVISOR_INSTITUCIONAL',
    'Asigna, reasigna y supervisa solicitudes de su institucion.'
),
(
    'AUDITOR',
    'Consulta registros de auditoria dentro del alcance autorizado.'
),
(
    'ADMINISTRADOR_SIGC',
    'Administra instituciones, unidades, tramites, usuarios, roles y permisos.'
)
ON CONFLICT (nombre) DO NOTHING;


-- ------------------------------------------------------------
-- 2. PERMISOS DEL CIUDADANO
-- ------------------------------------------------------------

INSERT INTO permiso (nombre, descripcion)
VALUES
(
    'PERFIL_PROPIO_CONSULTAR',
    'Consultar los datos de la cuenta propia.'
),
(
    'PERFIL_PROPIO_ACTUALIZAR',
    'Actualizar datos de contacto permitidos de la cuenta propia.'
),
(
    'SOLICITUD_PROPIA_CREAR',
    'Registrar solicitudes correspondientes al ciudadano autenticado.'
),
(
    'SOLICITUD_PROPIA_CONSULTAR',
    'Consultar solicitudes propias.'
),
(
    'HISTORIAL_PROPIO_CONSULTAR',
    'Consultar el historial de solicitudes propias.'
),
(
    'DOCUMENTO_PROPIO_PRESENTAR',
    'Presentar documentos asociados a solicitudes propias.'
),
(
    'PAGO_PROPIO_CONSULTAR',
    'Consultar ordenes y pagos asociados a solicitudes propias.'
),
(
    'PAGO_PROPIO_INICIAR',
    'Iniciar el flujo de pago de ordenes propias vigentes.'
),
(
    'RESULTADO_PROPIO_DESCARGAR',
    'Descargar resultados publicados de solicitudes propias.'
),
(
    'NOTIFICACION_PROPIA_CONSULTAR',
    'Consultar notificaciones del ciudadano autenticado.'
)
ON CONFLICT (nombre) DO NOTHING;


-- ------------------------------------------------------------
-- 3. PERMISOS DEL FUNCIONARIO INSTITUCIONAL
-- ------------------------------------------------------------

INSERT INTO permiso (nombre, descripcion)
VALUES
(
    'SOLICITUD_UNIDAD_CONSULTAR',
    'Consultar solicitudes correspondientes a su unidad autorizada.'
),
(
    'SOLICITUD_ASIGNADA_CONSULTAR',
    'Consultar solicitudes asignadas al funcionario.'
),
(
    'DOCUMENTO_REVISION_REGISTRAR',
    'Registrar resultados de revision de documentos.'
),
(
    'OBSERVACION_REGISTRAR',
    'Registrar observaciones de gestion con responsable y fecha.'
),
(
    'CORRECCION_SOLICITAR',
    'Solicitar correcciones documentales al ciudadano.'
),
(
    'ESTADO_SOLICITUD_ACTUALIZAR',
    'Actualizar estados mediante transiciones de negocio autorizadas.'
),
(
    'RESULTADO_GESTION_REGISTRAR',
    'Registrar aprobacion o rechazo institucional debidamente justificado.'
)
ON CONFLICT (nombre) DO NOTHING;


-- ------------------------------------------------------------
-- 4. PERMISOS DEL SUPERVISOR INSTITUCIONAL
-- ------------------------------------------------------------

INSERT INTO permiso (nombre, descripcion)
VALUES
(
    'SOLICITUD_INSTITUCION_CONSULTAR',
    'Consultar solicitudes de su institucion autorizada.'
),
(
    'SOLICITUD_ASIGNAR',
    'Asignar manualmente solicitudes a funcionarios habilitados.'
),
(
    'SOLICITUD_REASIGNAR',
    'Reasignar manualmente solicitudes a funcionarios habilitados.'
),
(
    'GESTION_SUPERVISAR',
    'Consultar avance, estados y plazos de las solicitudes.'
),
(
    'REPORTE_GESTION_CONSULTAR',
    'Consultar reportes y carga laboral de funcionarios.'
),
(
    'CONTROL_TRAMITE_REGISTRAR',
    'Registrar controles de supervision sin alterar el estado de la solicitud.'
),
(
    'INDICADOR_TRANSPARENCIA_CONSULTAR',
    'Consultar indicadores de transparencia de su institucion.'
)
ON CONFLICT (nombre) DO NOTHING;


-- ------------------------------------------------------------
-- 5. PERMISOS DEL AUDITOR
-- ------------------------------------------------------------

INSERT INTO permiso (nombre, descripcion)
VALUES
(
    'AUDITORIA_CONSULTAR',
    'Consultar registros de auditoria dentro del alcance autorizado.'
)
ON CONFLICT (nombre) DO NOTHING;


-- ------------------------------------------------------------
-- 6. PERMISOS DEL ADMINISTRADOR SIGC
-- ------------------------------------------------------------

INSERT INTO permiso (nombre, descripcion)
VALUES
(
    'INSTITUCION_ADMINISTRAR',
    'Administrar instituciones registradas en el SIGC.'
),
(
    'UNIDAD_ADMINISTRAR',
    'Administrar unidades organizativas.'
),
(
    'TRAMITE_ADMINISTRAR',
    'Administrar tramites y su informacion asociada.'
),
(
    'USUARIO_ADMINISTRAR',
    'Administrar cuentas y estados de usuarios.'
),
(
    'ROL_ADMINISTRAR',
    'Administrar roles del sistema.'
),
(
    'PERMISO_ADMINISTRAR',
    'Administrar el catalogo de permisos.'
),
(
    'USUARIO_ROL_ADMINISTRAR',
    'Asignar y gestionar roles y alcances de usuarios.'
),
(
    'FUNCIONARIO_UNIDAD_ADMINISTRAR',
    'Gestionar vinculaciones de funcionarios con unidades organizativas.'
)
ON CONFLICT (nombre) DO NOTHING;


-- ------------------------------------------------------------
-- 7. RELACIONES ENTRE ROLES Y PERMISOS
-- ------------------------------------------------------------

WITH asignaciones (nombre_rol, nombre_permiso) AS (
    VALUES

    -- CIUDADANO
    ('CIUDADANO', 'PERFIL_PROPIO_CONSULTAR'),
    ('CIUDADANO', 'PERFIL_PROPIO_ACTUALIZAR'),
    ('CIUDADANO', 'SOLICITUD_PROPIA_CREAR'),
    ('CIUDADANO', 'SOLICITUD_PROPIA_CONSULTAR'),
    ('CIUDADANO', 'HISTORIAL_PROPIO_CONSULTAR'),
    ('CIUDADANO', 'DOCUMENTO_PROPIO_PRESENTAR'),
    ('CIUDADANO', 'PAGO_PROPIO_CONSULTAR'),
    ('CIUDADANO', 'PAGO_PROPIO_INICIAR'),
    ('CIUDADANO', 'RESULTADO_PROPIO_DESCARGAR'),
    ('CIUDADANO', 'NOTIFICACION_PROPIA_CONSULTAR'),

    -- FUNCIONARIO INSTITUCIONAL
    ('FUNCIONARIO_INSTITUCIONAL', 'SOLICITUD_UNIDAD_CONSULTAR'),
    ('FUNCIONARIO_INSTITUCIONAL', 'SOLICITUD_ASIGNADA_CONSULTAR'),
    ('FUNCIONARIO_INSTITUCIONAL', 'DOCUMENTO_REVISION_REGISTRAR'),
    ('FUNCIONARIO_INSTITUCIONAL', 'OBSERVACION_REGISTRAR'),
    ('FUNCIONARIO_INSTITUCIONAL', 'CORRECCION_SOLICITAR'),
    ('FUNCIONARIO_INSTITUCIONAL', 'ESTADO_SOLICITUD_ACTUALIZAR'),
    ('FUNCIONARIO_INSTITUCIONAL', 'RESULTADO_GESTION_REGISTRAR'),

    -- SUPERVISOR INSTITUCIONAL
    ('SUPERVISOR_INSTITUCIONAL', 'SOLICITUD_INSTITUCION_CONSULTAR'),
    ('SUPERVISOR_INSTITUCIONAL', 'SOLICITUD_ASIGNAR'),
    ('SUPERVISOR_INSTITUCIONAL', 'SOLICITUD_REASIGNAR'),
    ('SUPERVISOR_INSTITUCIONAL', 'GESTION_SUPERVISAR'),
    ('SUPERVISOR_INSTITUCIONAL', 'REPORTE_GESTION_CONSULTAR'),
    ('SUPERVISOR_INSTITUCIONAL', 'CONTROL_TRAMITE_REGISTRAR'),
    ('SUPERVISOR_INSTITUCIONAL', 'INDICADOR_TRANSPARENCIA_CONSULTAR'),

    -- AUDITOR
    ('AUDITOR', 'AUDITORIA_CONSULTAR'),

    -- ADMINISTRADOR SIGC
    ('ADMINISTRADOR_SIGC', 'INSTITUCION_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'UNIDAD_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'TRAMITE_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'USUARIO_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'ROL_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'PERMISO_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'USUARIO_ROL_ADMINISTRAR'),
    ('ADMINISTRADOR_SIGC', 'FUNCIONARIO_UNIDAD_ADMINISTRAR')
)

INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT
    r.id_rol,
    p.id_permiso
FROM asignaciones a
INNER JOIN rol r
    ON r.nombre = a.nombre_rol
INNER JOIN permiso p
    ON p.nombre = a.nombre_permiso
ON CONFLICT (id_rol, id_permiso) DO NOTHING;


-- ------------------------------------------------------------
-- 8. VALIDAR EL CATALOGO GENERADO
-- ------------------------------------------------------------

DO $validacion$
DECLARE
    v_roles INTEGER;
    v_permisos INTEGER;
    v_relaciones INTEGER;
BEGIN

    SELECT COUNT(*)
    INTO v_roles
    FROM rol
    WHERE nombre IN (
        'CIUDADANO',
        'FUNCIONARIO_INSTITUCIONAL',
        'SUPERVISOR_INSTITUCIONAL',
        'AUDITOR',
        'ADMINISTRADOR_SIGC'
    );

    SELECT COUNT(*)
    INTO v_permisos
    FROM permiso
    WHERE nombre IN (
        'PERFIL_PROPIO_CONSULTAR',
        'PERFIL_PROPIO_ACTUALIZAR',
        'SOLICITUD_PROPIA_CREAR',
        'SOLICITUD_PROPIA_CONSULTAR',
        'HISTORIAL_PROPIO_CONSULTAR',
        'DOCUMENTO_PROPIO_PRESENTAR',
        'PAGO_PROPIO_CONSULTAR',
        'PAGO_PROPIO_INICIAR',
        'RESULTADO_PROPIO_DESCARGAR',
        'NOTIFICACION_PROPIA_CONSULTAR',
        'SOLICITUD_UNIDAD_CONSULTAR',
        'SOLICITUD_ASIGNADA_CONSULTAR',
        'DOCUMENTO_REVISION_REGISTRAR',
        'OBSERVACION_REGISTRAR',
        'CORRECCION_SOLICITAR',
        'ESTADO_SOLICITUD_ACTUALIZAR',
        'RESULTADO_GESTION_REGISTRAR',
        'SOLICITUD_INSTITUCION_CONSULTAR',
        'SOLICITUD_ASIGNAR',
        'SOLICITUD_REASIGNAR',
        'GESTION_SUPERVISAR',
        'REPORTE_GESTION_CONSULTAR',
        'CONTROL_TRAMITE_REGISTRAR',
        'INDICADOR_TRANSPARENCIA_CONSULTAR',
        'AUDITORIA_CONSULTAR',
        'INSTITUCION_ADMINISTRAR',
        'UNIDAD_ADMINISTRAR',
        'TRAMITE_ADMINISTRAR',
        'USUARIO_ADMINISTRAR',
        'ROL_ADMINISTRAR',
        'PERMISO_ADMINISTRAR',
        'USUARIO_ROL_ADMINISTRAR',
        'FUNCIONARIO_UNIDAD_ADMINISTRAR'
    );

    SELECT COUNT(*)
    INTO v_relaciones
    FROM rol_permiso rp
    INNER JOIN rol r
        ON r.id_rol = rp.id_rol
    WHERE r.nombre IN (
        'CIUDADANO',
        'FUNCIONARIO_INSTITUCIONAL',
        'SUPERVISOR_INSTITUCIONAL',
        'AUDITOR',
        'ADMINISTRADOR_SIGC'
    );

    IF v_roles <> 5 THEN
        RAISE EXCEPTION 'Se esperaban 5 roles y se encontraron %.', v_roles;
    END IF;

    IF v_permisos <> 33 THEN
        RAISE EXCEPTION 'Se esperaban 33 permisos y se encontraron %.', v_permisos;
    END IF;

    IF v_relaciones <> 33 THEN
        RAISE EXCEPTION 'Se esperaban 33 relaciones y se encontraron %.', v_relaciones;
    END IF;

END;
$validacion$;

COMMIT;
