
-- ============================================================
-- SIGC - DATOS DE DEMOSTRACION DEL CATALOGO
-- No representa informacion oficial vigente del GAMLP.
-- Ejecucion repetible: evita duplicar registros existentes.
-- ============================================================

BEGIN;

DO $seed$

DECLARE
    v_id_institucion INTEGER;
    v_id_direccion INTEGER;
    v_id_unidad INTEGER;
    v_id_tramite INTEGER;
    v_id_requisito_identificacion INTEGER;
    v_id_requisito_establecimiento INTEGER;
    v_id_credenciales INTEGER;
    v_id_ciudadania INTEGER;

BEGIN

    -- --------------------------------------------------------
    -- 1. INSTITUCION
    -- --------------------------------------------------------

    SELECT id_institucion
    INTO v_id_institucion
    FROM institucion
    WHERE sigla = 'GAMLP-DEMO'
    LIMIT 1;

    IF v_id_institucion IS NULL THEN

        INSERT INTO institucion (
            nombre,
            sigla,
            descripcion,
            estado
        )
        VALUES (
            'Gobierno Autonomo Municipal de La Paz (DEMO)',
            'GAMLP-DEMO',
            'Registro de demostracion del prototipo SIGC. No constituye una ficha institucional oficial.',
            'ACTIVA'
        )
        RETURNING id_institucion INTO v_id_institucion;

    END IF;


    -- --------------------------------------------------------
    -- 2. UNIDAD ORGANIZATIVA: DIRECCION
    -- --------------------------------------------------------

    SELECT id_unidad
    INTO v_id_direccion
    FROM unidad_organizativa
    WHERE id_institucion = v_id_institucion
      AND nombre = 'Direccion de Actividades Economicas y Mercados (DEMO)'
    LIMIT 1;

    IF v_id_direccion IS NULL THEN

        INSERT INTO unidad_organizativa (
            id_institucion,
            id_unidad_padre,
            nombre,
            nivel,
            descripcion,
            estado
        )
        VALUES (
            v_id_institucion,
            NULL,
            'Direccion de Actividades Economicas y Mercados (DEMO)',
            'DIRECCION',
            'Unidad organizativa ilustrativa. Su estructura debe validarse con la institucion.',
            'ACTIVA'
        )
        RETURNING id_unidad INTO v_id_direccion;

    END IF;


    -- --------------------------------------------------------
    -- 3. UNIDAD ORGANIZATIVA: UNIDAD DEPENDIENTE
    -- --------------------------------------------------------

    SELECT id_unidad
    INTO v_id_unidad
    FROM unidad_organizativa
    WHERE id_institucion = v_id_institucion
      AND nombre = 'Unidad de Actividades Economicas de Subalcaldia Macrodistrital (DEMO)'
    LIMIT 1;

    IF v_id_unidad IS NULL THEN

        INSERT INTO unidad_organizativa (
            id_institucion,
            id_unidad_padre,
            nombre,
            nivel,
            descripcion,
            estado
        )
        VALUES (
            v_id_institucion,
            v_id_direccion,
            'Unidad de Actividades Economicas de Subalcaldia Macrodistrital (DEMO)',
            'UNIDAD',
            'Unidad dependiente ilustrativa. La dependencia organizativa debe validarse.',
            'ACTIVA'
        )
        RETURNING id_unidad INTO v_id_unidad;

    END IF;


    -- --------------------------------------------------------
    -- 4. TRAMITE DEMOSTRATIVO
    -- --------------------------------------------------------

    SELECT id_tramite
    INTO v_id_tramite
    FROM tramite
    WHERE id_institucion = v_id_institucion
      AND nombre = 'Licencia de Funcionamiento para actividades economicas (DEMO)'
    LIMIT 1;

    IF v_id_tramite IS NULL THEN

        INSERT INTO tramite (
            id_institucion,
            nombre,
            descripcion,
            costo,
            plazo_dias,
            canales_atencion,
            estado,
            requiere_pago
        )
        VALUES (
            v_id_institucion,
            'Licencia de Funcionamiento para actividades economicas (DEMO)',
            'Registro ilustrativo para probar el catalogo SIGC. Los requisitos, costos, plazos, canales de atencion, inspecciones y condiciones de autenticacion deben validarse con fuentes institucionales. El costo cero de este registro es solamente un valor de demostracion y no significa que el tramite real sea gratuito.',
            0,
            NULL,
            'DEMO - validar canales oficiales',
            'ACTIVO',
            FALSE
        )
        RETURNING id_tramite INTO v_id_tramite;

    END IF;


    -- --------------------------------------------------------
    -- 5. REQUISITO DEMOSTRATIVO: IDENTIFICACION
    -- --------------------------------------------------------

    SELECT id_requisito
    INTO v_id_requisito_identificacion
    FROM requisito
    WHERE nombre = 'Identificacion de la persona solicitante (DEMO)'
    LIMIT 1;

    IF v_id_requisito_identificacion IS NULL THEN

        INSERT INTO requisito (
            nombre,
            descripcion,
            tipo
        )
        VALUES (
            'Identificacion de la persona solicitante (DEMO)',
            'Requisito ilustrativo. El documento, formato, vigencia y condiciones de presentacion deben validarse con el GAMLP.',
            'DEMO'
        )
        RETURNING id_requisito INTO v_id_requisito_identificacion;

    END IF;


    -- --------------------------------------------------------
    -- 6. REQUISITO DEMOSTRATIVO: ESTABLECIMIENTO
    -- --------------------------------------------------------

    SELECT id_requisito
    INTO v_id_requisito_establecimiento
    FROM requisito
    WHERE nombre = 'Documentacion del establecimiento (DEMO)'
    LIMIT 1;

    IF v_id_requisito_establecimiento IS NULL THEN

        INSERT INTO requisito (
            nombre,
            descripcion,
            tipo
        )
        VALUES (
            'Documentacion del establecimiento (DEMO)',
            'Requisito ilustrativo. La documentacion exacta debe determinarse a partir de informacion oficial vigente.',
            'DEMO'
        )
        RETURNING id_requisito INTO v_id_requisito_establecimiento;

    END IF;


    -- --------------------------------------------------------
    -- 7. RELACION ENTRE TRAMITE Y REQUISITOS
    -- --------------------------------------------------------

    INSERT INTO tramite_requisito (
        id_tramite,
        id_requisito,
        obligatorio,
        observaciones
    )
    VALUES
    (
        v_id_tramite,
        v_id_requisito_identificacion,
        TRUE,
        'Obligatoriedad ilustrativa; validar con el GAMLP.'
    ),
    (
        v_id_tramite,
        v_id_requisito_establecimiento,
        TRUE,
        'Obligatoriedad ilustrativa; validar con el GAMLP.'
    )
    ON CONFLICT (id_tramite, id_requisito)
    DO NOTHING;


    -- --------------------------------------------------------
    -- 8. MECANISMO: CREDENCIALES SIGC
    -- --------------------------------------------------------

    INSERT INTO mecanismo_autenticacion (
        nombre,
        descripcion,
        estado
    )
    VALUES (
        'CREDENCIALES_SIGC',
        'Mecanismo local de acceso del prototipo SIGC.',
        'ACTIVO'
    )
    ON CONFLICT (nombre)
    DO NOTHING;

    SELECT id_mecanismo
    INTO v_id_credenciales
    FROM mecanismo_autenticacion
    WHERE nombre = 'CREDENCIALES_SIGC';


    -- --------------------------------------------------------
    -- 9. MECANISMO: CIUDADANIA DIGITAL
    -- --------------------------------------------------------

    INSERT INTO mecanismo_autenticacion (
        nombre,
        descripcion,
        estado
    )
    VALUES (
        'CIUDADANIA_DIGITAL',
        'Integracion pendiente de validacion y autorizacion institucional para el prototipo.',
        'INACTIVO'
    )
    ON CONFLICT (nombre)
    DO NOTHING;

    SELECT id_mecanismo
    INTO v_id_ciudadania
    FROM mecanismo_autenticacion
    WHERE nombre = 'CIUDADANIA_DIGITAL';


    -- --------------------------------------------------------
    -- 10. RELACION DE AUTENTICACION DEL TRAMITE DEMO
    -- --------------------------------------------------------

    INSERT INTO tramite_autenticacion (
        id_tramite,
        id_mecanismo,
        nivel_verificacion
    )
    VALUES (
        v_id_tramite,
        v_id_credenciales,
        'DEMO'
    )
    ON CONFLICT (id_tramite, id_mecanismo)
    DO NOTHING;

END;

$seed$;

COMMIT;
