-- Apply before enabling registration. Existing profiles remain approved.
BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'approved'
  CHECK (account_status IN ('pending', 'approved', 'rejected'));

CREATE OR REPLACE FUNCTION public.registration_validation_ready()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT true $$;
REVOKE ALL ON FUNCTION public.registration_validation_ready() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registration_validation_ready() TO service_role;

CREATE OR REPLACE FUNCTION public.block_pending_registration()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF COALESCE(NEW.raw_app_meta_data->>'admin_created', 'false') <> 'true' THEN
    NEW.banned_until := '9999-12-31 00:00:00+00'::timestamptz;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS block_pending_registration ON auth.users;
CREATE TRIGGER block_pending_registration BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.block_pending_registration();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  admin_created boolean := COALESCE(NEW.raw_app_meta_data->>'admin_created', 'false') = 'true';
BEGIN
  INSERT INTO public.profiles (
    id, email, full_name, department, subsidiary, job_title, phone_number,
    role, avatar_url, is_active, account_status
  ) VALUES (
    NEW.id, NEW.email,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(NEW.email, '@', 1)),
    CASE WHEN admin_created THEN COALESCE(NEW.raw_user_meta_data->>'department', 'Non affecté') ELSE 'Non affecté' END,
    CASE WHEN admin_created THEN COALESCE(NEW.raw_user_meta_data->>'subsidiary', 'Non affectée') ELSE 'Non affectée' END,
    CASE WHEN admin_created THEN NEW.raw_user_meta_data->>'job_title' END,
    CASE WHEN admin_created THEN NEW.raw_user_meta_data->>'phone_number' END,
    CASE WHEN admin_created THEN COALESCE(NEW.raw_user_meta_data->>'role', 'user') ELSE 'user' END,
    CASE WHEN admin_created THEN NEW.raw_user_meta_data->>'avatar_url' END,
    admin_created, CASE WHEN admin_created THEN 'approved' ELSE 'pending' END
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- GoTrue can write trusted app_metadata after the initial INSERT.
CREATE OR REPLACE FUNCTION public.prepare_admin_created_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF COALESCE(OLD.raw_app_meta_data->>'admin_created', 'false') <> 'true'
     AND NEW.raw_app_meta_data->>'admin_created' = 'true' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles WHERE id = NEW.id AND account_status = 'pending'
    ) THEN
      RAISE EXCEPTION 'Admin-created account is not pending';
    END IF;
    IF EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = NEW.id) THEN
      RAISE EXCEPTION 'registration_has_sessions';
    END IF;
    NEW.banned_until := NULL;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS prepare_admin_created_user ON auth.users;
CREATE TRIGGER prepare_admin_created_user BEFORE UPDATE OF raw_app_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.prepare_admin_created_user();

CREATE OR REPLACE FUNCTION public.complete_admin_created_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF COALESCE(OLD.raw_app_meta_data->>'admin_created', 'false') <> 'true'
     AND NEW.raw_app_meta_data->>'admin_created' = 'true' THEN
    UPDATE public.profiles SET
      department = COALESCE(NEW.raw_user_meta_data->>'department', 'Non affecté'),
      subsidiary = COALESCE(NEW.raw_user_meta_data->>'subsidiary', 'Non affectée'),
      job_title = NEW.raw_user_meta_data->>'job_title',
      phone_number = NEW.raw_user_meta_data->>'phone_number',
      role = COALESCE(NEW.raw_user_meta_data->>'role', 'user'),
      avatar_url = NEW.raw_user_meta_data->>'avatar_url',
      account_status = 'approved',
      is_active = true
    WHERE id = NEW.id AND account_status = 'pending';
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Admin-created account is not pending';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS complete_admin_created_user ON auth.users;
CREATE TRIGGER complete_admin_created_user AFTER UPDATE OF raw_app_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.complete_admin_created_user();

CREATE OR REPLACE FUNCTION public.protect_registration_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated') AND (
    NEW.id IS DISTINCT FROM OLD.id OR NEW.role IS DISTINCT FROM OLD.role OR
    NEW.is_active IS DISTINCT FROM OLD.is_active OR
    NEW.account_status IS DISTINCT FROM OLD.account_status
  ) THEN
    RAISE EXCEPTION 'Registration access fields cannot be changed directly';
  END IF;
  IF NEW.account_status <> 'approved' AND NEW.is_active IS TRUE THEN
    RAISE EXCEPTION 'Unapproved accounts cannot be active';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS protect_registration_fields ON public.profiles;
CREATE TRIGGER protect_registration_fields BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_registration_fields();
REVOKE INSERT, DELETE, TRUNCATE ON public.profiles FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.sync_registration_decision()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
    IF OLD.account_status <> 'pending' OR NEW.account_status NOT IN ('approved', 'rejected') THEN
      RAISE EXCEPTION 'Invalid registration transition';
    END IF;
    IF EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = NEW.id) THEN
      RAISE EXCEPTION 'registration_has_sessions';
    END IF;
    IF NEW.account_status = 'approved' THEN
      IF EXISTS (
        SELECT 1 FROM auth.users
        WHERE id = NEW.id AND raw_app_meta_data->>'admin_created' = 'true'
      ) THEN
        RETURN NEW;
      END IF;
      UPDATE auth.users SET banned_until = NULL, encrypted_password = NULL
      WHERE id = NEW.id AND email_confirmed_at IS NULL;
    ELSE
      UPDATE auth.users SET banned_until = '9999-12-31 00:00:00+00'::timestamptz
      WHERE id = NEW.id;
    END IF;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Auth account missing or email confirmed before validation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sync_registration_decision ON public.profiles;
CREATE TRIGGER sync_registration_decision AFTER UPDATE OF account_status ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_registration_decision();

NOTIFY pgrst, 'reload schema';
COMMIT;
