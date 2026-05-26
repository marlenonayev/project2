
-- Realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER TABLE public.notifications REPLICA IDENTITY FULL;

-- Allow trigger-driven inserts (security definer functions bypass RLS, so add a permissive system insert)
CREATE POLICY "System can insert notifications"
ON public.notifications FOR INSERT WITH CHECK (true);

-- Email lookup helper (security definer to read auth.users safely)
CREATE OR REPLACE FUNCTION public.find_user_id_by_email(_email text)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(_email) LIMIT 1;
$$;

-- Notify recipient when a record is shared
CREATE OR REPLACE FUNCTION public.notify_on_record_share()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notifications(user_id, title, message, category, link)
  VALUES (NEW.shared_with_id, 'С вами поделились записью',
          'Вы получили доступ (' || NEW.permission || ') к записи',
          'share', '/records');
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_notify_on_record_share ON public.record_shares;
CREATE TRIGGER trg_notify_on_record_share
AFTER INSERT ON public.record_shares
FOR EACH ROW EXECUTE FUNCTION public.notify_on_record_share();

-- Notify user when their role changes
CREATE OR REPLACE FUNCTION public.notify_on_role_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notifications(user_id, title, message, category, link)
  VALUES (NEW.user_id, 'Изменена ваша роль',
          'Действие: ' || NEW.action || ' / роль: ' || NEW.role::text,
          'security', '/security');
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS trg_notify_on_role_change ON public.role_change_history;
CREATE TRIGGER trg_notify_on_role_change
AFTER INSERT ON public.role_change_history
FOR EACH ROW EXECUTE FUNCTION public.notify_on_role_change();

-- Auto-update updated_at on personal_records
DROP TRIGGER IF EXISTS trg_personal_records_updated ON public.personal_records;
CREATE TRIGGER trg_personal_records_updated
BEFORE UPDATE ON public.personal_records
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Allow recipients to read shared records via additional RLS policy
CREATE POLICY "Shared recipients can read records"
ON public.personal_records FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.record_shares s
    WHERE s.record_id = personal_records.id
      AND s.shared_with_id = auth.uid()
      AND (s.expires_at IS NULL OR s.expires_at > now())
  )
);

-- Allow shared editors to update
CREATE POLICY "Shared editors can update records"
ON public.personal_records FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.record_shares s
    WHERE s.record_id = personal_records.id
      AND s.shared_with_id = auth.uid()
      AND s.permission = 'edit'
      AND (s.expires_at IS NULL OR s.expires_at > now())
  )
);
