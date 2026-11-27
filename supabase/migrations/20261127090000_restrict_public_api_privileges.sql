-- ============================================================
-- SIGC - RESTRICCION DE PRIVILEGIOS DE LA DATA API
-- Fecha: 2026-11-27
--
-- La aplicacion utiliza Express + pg para acceder a PostgreSQL.
-- El frontend no utiliza directamente la Data API de Supabase.
--
-- Los permisos de los usuarios de SIGC se aplican en el backend.
-- Esta migracion restringe los roles de la Data API.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. REVOCAR PRIVILEGIOS DE LOS OBJETOS EXISTENTES
-- ------------------------------------------------------------

REVOKE ALL PRIVILEGES
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated, service_role;

REVOKE ALL PRIVILEGES
ON ALL SEQUENCES IN SCHEMA public
FROM anon, authenticated, service_role;

REVOKE EXECUTE
ON ALL FUNCTIONS IN SCHEMA public
FROM anon, authenticated, service_role;


-- ------------------------------------------------------------
-- 2. RESTRINGIR TABLAS FUTURAS CREADAS POR POSTGRES
-- ------------------------------------------------------------

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE ALL ON TABLES
FROM anon, authenticated, service_role;


-- ------------------------------------------------------------
-- 3. RESTRINGIR SECUENCIAS FUTURAS
-- ------------------------------------------------------------

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE ALL ON SEQUENCES
FROM anon, authenticated, service_role;


-- ------------------------------------------------------------
-- 4. RESTRINGIR FUNCIONES FUTURAS EN PUBLIC
-- ------------------------------------------------------------

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE ALL ON FUNCTIONS
FROM anon, authenticated, service_role;


-- ------------------------------------------------------------
-- 5. REVOCAR EXECUTE PUBLICO PREDETERMINADO
--
-- Esta configuracion tiene alcance global para las funciones
-- futuras creadas por postgres, no solo para el esquema public.
-- Las funciones que necesiten acceso deberan recibir un GRANT
-- EXECUTE explicito para los roles correspondientes.
-- ------------------------------------------------------------

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

COMMIT;
