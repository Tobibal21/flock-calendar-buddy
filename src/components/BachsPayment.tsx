import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { bachsCreateCheckout, bachsStatus } from "@/lib/bachs.functions";
import { useSubscription } from "@/hooks/useSubscription";

export function BachsPayment({ source, checkoutId }: { source?: string; checkoutId?: string }) {
  const getStatus = useServerFn(bachsStatus);
  const createCheckout = useServerFn(bachsCreateCheckout);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { subscription } = useSubscription();
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [polling, setPolling] = useState(source === "bachs" && Boolean(checkoutId));
  const finished = useRef(false);
  const status = useQuery({
    queryKey: ["bachs-status", checkoutId],
    queryFn: () => getStatus({ data: { checkoutId } }),
    retry: false,
    refetchInterval: polling ? 2000 : false,
  });
  useEffect(() => {
    if (!polling) return;
    const stop = setTimeout(() => setPolling(false), 60_000);
    return () => clearTimeout(stop);
  }, [polling]);
  useEffect(() => {
    if (source !== "bachs" || !status.data?.confirmed || finished.current) return;
    finished.current = true;
    setPolling(false);
    queryClient.invalidateQueries({ queryKey: ["subscription"] });
    toast.success("Payment confirmed. One month of access added.");
    navigate({ to: "/dashboard" });
  }, [source, status.data?.confirmed, navigate, queryClient]);
  const checkout = useMutation({
    mutationFn: createCheckout,
    onSuccess: (result) => { window.location.href = result.checkoutUrl; },
    onError: (error: Error) => toast.error(error.message || "Could not start checkout."),
  });
  if (!status.data?.enabled) return null;
  const sandbox = status.data.environment === "sandbox";
  const paystackConflict = subscription?.payment_provider !== "bachs" && (
    subscription?.status === "active" || (Boolean(subscription?.paystack_subscription_code) && subscription?.status !== "canceled")
  );
  const start = () => {
    const id = attemptId ?? status.data?.attemptId ?? crypto.randomUUID();
    setAttemptId(id);
    checkout.mutate({ data: { attemptId: id } });
  };
  return (
    <section className="mt-6 border-t border-border pt-5" aria-label={`Bachs ${sandbox ? "sandbox " : ""}payment`}>
      <p className="text-sm font-semibold">Flock Keeper Monthly · ₦1,000</p>
      <p className="mt-1 text-xs text-muted-foreground">{sandbox ? "Sandbox test only. " : ""}One payment adds one month. No automatic renewal.</p>
      {source === "bachs" && !status.data.confirmed ? (
        <div className="mt-3" role="status">
          <p className="text-sm">{polling ? "Confirming your payment..." : "Your payment is not confirmed yet. Check again shortly."}</p>
          {!checkoutId && <p className="mt-1 text-xs text-muted-foreground">Return using the payment confirmation link from Bachs.</p>}
          {!polling && checkoutId && <Button variant="outline" className="mt-2" onClick={() => { setPolling(true); status.refetch(); }}>Check payment status</Button>}
        </div>
      ) : (
        <Button variant="outline" className="mt-3 w-full" onClick={start} disabled={checkout.isPending || paystackConflict}>
          {checkout.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Pay with Bachs{sandbox ? " (test)" : ""}
        </Button>
      )}
      {paystackConflict && <p className="mt-2 text-xs text-muted-foreground">Your Paystack subscription must end before you can pay with Bachs.</p>}
    </section>
  );
}
