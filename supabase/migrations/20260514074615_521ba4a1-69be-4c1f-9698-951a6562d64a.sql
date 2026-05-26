
-- ============== PERMISSIONS / RBAC ==============
CREATE TYPE public.app_permission AS ENUM (
  'records.read.all','records.write.all','records.delete.all',
  'users.manage','roles.manage','audit.read','settings.manage',
  'invitations.manage','departments.manage','sessions.manage'
);

CREATE TABLE public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role app_role NOT NULL,
  permission app_permission NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(role, permission)
);
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authed can view role_permissions" ON public.role_permissions FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage role_permissions" ON public.role_permissions FOR ALL USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

INSERT INTO public.role_permissions (role, permission) VALUES
  ('superadmin','records.read.all'),('superadmin','records.write.all'),('superadmin','records.delete.all'),
  ('superadmin','users.manage'),('superadmin','roles.manage'),('superadmin','audit.read'),
  ('superadmin','settings.manage'),('superadmin','invitations.manage'),('superadmin','departments.manage'),('superadmin','sessions.manage'),
  ('admin','records.read.all'),('admin','users.manage'),('admin','roles.manage'),('admin','audit.read'),
  ('admin','settings.manage'),('admin','invitations.manage'),('admin','departments.manage'),('admin','sessions.manage'),
  ('auditor','audit.read');

CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _perm app_permission)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.role_permissions rp ON rp.role = ur.role
    WHERE ur.user_id = _user_id AND rp.permission = _perm
  );
$$;

-- Расширение user_roles: временный доступ, кто выдал
ALTER TABLE public.user_roles
  ADD COLUMN IF NOT EXISTS expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS granted_by uuid,
  ADD COLUMN IF NOT EXISTS reason text;

-- История изменений ролей
CREATE TABLE public.role_change_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role app_role NOT NULL,
  action text NOT NULL CHECK (action IN ('granted','revoked','expired')),
  performed_by uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.role_change_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read role history" ON public.role_change_history FOR SELECT USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin') OR has_role(auth.uid(),'auditor'));
CREATE POLICY "Admins write role history" ON public.role_change_history FOR INSERT WITH CHECK (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- Запросы на повышение прав
CREATE TABLE public.access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  requested_role app_role NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','denied')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own requests" ON public.access_requests FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Users create own requests" ON public.access_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins update requests" ON public.access_requests FOR UPDATE USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- ============== DEPARTMENTS ==============
CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authed view departments" ON public.departments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage departments" ON public.departments FOR ALL USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

CREATE TABLE public.department_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(department_id, user_id)
);
ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authed view dept members" ON public.department_members FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Admins manage dept members" ON public.department_members FOR ALL USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- ============== INVITATIONS ==============
CREATE TABLE public.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  invited_by uuid NOT NULL,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24),'hex'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked','expired')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage invitations" ON public.invitations FOR ALL USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- ============== 2FA / SESSIONS / IP WHITELIST ==============
CREATE TABLE public.user_2fa (
  user_id uuid PRIMARY KEY,
  secret text NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  backup_codes text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users own 2fa" ON public.user_2fa FOR ALL USING (auth.uid() = user_id);

CREATE TABLE public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  device text,
  ip_address text,
  user_agent text,
  is_active boolean NOT NULL DEFAULT true,
  last_seen timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own sessions" ON public.user_sessions FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Users create own sessions" ON public.user_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own sessions" ON public.user_sessions FOR UPDATE USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Users delete own sessions" ON public.user_sessions FOR DELETE USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

CREATE TABLE public.login_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  ip_address text,
  user_agent text,
  alert_type text NOT NULL,
  details jsonb,
  acknowledged boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.login_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own alerts" ON public.login_alerts FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Users insert own alerts" ON public.login_alerts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own alerts" ON public.login_alerts FOR UPDATE USING (auth.uid() = user_id);

CREATE TABLE public.ip_whitelist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address text NOT NULL,
  description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ip_whitelist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage ip_whitelist" ON public.ip_whitelist FOR ALL USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- ============== RECORDS: categories, tags, versions, trash, sharing ==============
CREATE TABLE public.record_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  color text DEFAULT '#3b82f6',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, name)
);
ALTER TABLE public.record_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users own categories" ON public.record_categories FOR ALL USING (auth.uid() = user_id);

ALTER TABLE public.personal_records
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.record_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS tags text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE TABLE public.record_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.personal_records(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  version_number integer NOT NULL,
  encrypted_data text NOT NULL,
  iv text NOT NULL,
  data_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.record_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own versions" ON public.record_versions FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Users insert own versions" ON public.record_versions FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.create_record_version()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v int;
BEGIN
  SELECT COALESCE(MAX(version_number),0)+1 INTO v FROM public.record_versions WHERE record_id = OLD.id;
  INSERT INTO public.record_versions(record_id,user_id,version_number,encrypted_data,iv,data_hash)
  VALUES (OLD.id, OLD.user_id, v, OLD.encrypted_data, OLD.iv, OLD.data_hash);
  RETURN NEW;
END; $$;

CREATE TRIGGER trg_record_versions
  BEFORE UPDATE ON public.personal_records
  FOR EACH ROW
  WHEN (OLD.encrypted_data IS DISTINCT FROM NEW.encrypted_data)
  EXECUTE FUNCTION public.create_record_version();

CREATE TABLE public.record_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id uuid NOT NULL REFERENCES public.personal_records(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  shared_with_id uuid NOT NULL,
  permission text NOT NULL DEFAULT 'read' CHECK (permission IN ('read','write')),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(record_id, shared_with_id)
);
ALTER TABLE public.record_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manage shares" ON public.record_shares FOR ALL USING (auth.uid() = owner_id);
CREATE POLICY "Recipient view shares" ON public.record_shares FOR SELECT USING (auth.uid() = shared_with_id);

-- ============== NOTIFICATIONS / CONSENTS / DELETION ==============
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  category text NOT NULL DEFAULT 'info',
  is_read boolean NOT NULL DEFAULT false,
  link text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users own notifications" ON public.notifications FOR ALL USING (auth.uid() = user_id);

CREATE TABLE public.notification_prefs (
  user_id uuid PRIMARY KEY,
  email_login_alerts boolean NOT NULL DEFAULT true,
  email_role_changes boolean NOT NULL DEFAULT true,
  email_share_received boolean NOT NULL DEFAULT true,
  inapp_all boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notification_prefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users own prefs" ON public.notification_prefs FOR ALL USING (auth.uid() = user_id);

CREATE TABLE public.consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  consent_type text NOT NULL,
  granted boolean NOT NULL,
  version text NOT NULL DEFAULT '1.0',
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users own consents" ON public.consents FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin') OR has_role(auth.uid(),'auditor'));
CREATE POLICY "Users add own consents" ON public.consents FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  reason text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','denied','completed')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  scheduled_for timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own deletion req" ON public.deletion_requests FOR SELECT USING (auth.uid() = user_id OR has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));
CREATE POLICY "Users create deletion req" ON public.deletion_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins update deletion req" ON public.deletion_requests FOR UPDATE USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'superadmin'));

-- ============== INDEXES ==============
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_created ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_personal_records_user_deleted ON public.personal_records(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_active ON public.user_sessions(user_id, is_active);
