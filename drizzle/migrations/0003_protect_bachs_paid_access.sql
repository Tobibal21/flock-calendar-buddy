CREATE OR REPLACE FUNCTION public.protect_bachs_paid_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE paid_end timestamptz;
BEGIN
SELECT paid_through INTO paid_end FROM public.bachs_access WHERE user_id=OLD.user_id;
IF paid_end > now() THEN
  NEW.payment_provider := 'bachs';
  NEW.status := 'active';
  NEW.current_period_end := greatest(paid_end, CASE WHEN OLD.payment_provider='bachs' THEN OLD.current_period_end ELSE paid_end END);
END IF;
RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.protect_bachs_paid_access() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER subscribers_protect_bachs_paid_access BEFORE UPDATE ON public.subscribers FOR EACH ROW EXECUTE FUNCTION public.protect_bachs_paid_access();