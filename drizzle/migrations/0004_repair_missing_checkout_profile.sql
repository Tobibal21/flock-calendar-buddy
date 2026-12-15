CREATE OR REPLACE FUNCTION public.reserve_billing_checkout(p_user_id uuid,p_provider text,p_attempt_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.subscribers; l public.billing_checkout_locks;
BEGIN
IF p_provider NOT IN ('bachs','paystack') THEN RAISE EXCEPTION 'Invalid provider'; END IF;
SELECT * INTO s FROM public.subscribers WHERE user_id=p_user_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Account billing record missing'; END IF;
IF p_provider='bachs' AND coalesce(s.payment_provider,'paystack')='paystack' AND ((s.status='active' AND (s.current_period_end IS NULL OR s.current_period_end>now())) OR (s.paystack_subscription_code IS NOT NULL AND s.status<>'canceled')) THEN RAISE EXCEPTION 'Finish or cancel your Paystack subscription before using Bachs'; END IF;
IF p_provider='paystack' AND EXISTS(SELECT 1 FROM public.bachs_access WHERE user_id=p_user_id AND paid_through>now()) THEN RAISE EXCEPTION 'Your Bachs access is still active. Pay again with Bachs or wait until it ends'; END IF;
INSERT INTO public.profiles(id) VALUES(p_user_id) ON CONFLICT(id) DO NOTHING;
SELECT * INTO l FROM public.billing_checkout_locks WHERE user_id=p_user_id;
IF FOUND AND l.expires_at>now() AND (l.provider<>p_provider OR (p_provider='bachs' AND l.attempt_id<>p_attempt_id)) THEN RAISE EXCEPTION 'Another checkout is still open. Complete it or wait until it expires'; END IF;
INSERT INTO public.billing_checkout_locks VALUES(p_user_id,p_provider,p_attempt_id,now()+interval '65 minutes') ON CONFLICT(user_id) DO UPDATE SET provider=excluded.provider,attempt_id=excluded.attempt_id,expires_at=excluded.expires_at;
END $$;
REVOKE ALL ON FUNCTION public.reserve_billing_checkout(uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_billing_checkout(uuid,text,uuid) TO service_role;