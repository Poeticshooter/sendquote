-- Migration: Allow quote acceptance from sent / opened / changes_requested
--
-- Bug (audit C3): opening a public quote link flips status sent -> opened
-- (increment_quote_view, 20260618_quote_tracking.sql), but accept_quote only
-- accepted status = 'sent', so any buyer who actually viewed the quote
-- before signing was rejected. A buyer who requested changes likewise
-- could never accept afterwards.
--
-- This replaces accept_quote (last defined in
-- 20260617_encryption_and_fixes.sql) with the same body except:
--   * status allowlist is ('sent', 'opened', 'changes_requested')
--   * deleted / expired quotes are rejected inside the RPC as well as in
--     the API route (defence in depth; the route check alone races)
--   * the final UPDATE is guarded by the same allowlist
--   * SET search_path pinned on this SECURITY DEFINER function

CREATE OR REPLACE FUNCTION public.accept_quote(
  p_public_token TEXT,
  p_signatory_name TEXT,
  p_signatory_email TEXT,
  p_signature_data TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quote RECORD;
  v_invoice_number TEXT;
BEGIN
  SELECT id, user_id, client_name, client_email, status,
         subtotal, gst_rate, gst_amount, total,
         cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount,
         organization_id, quote_number, is_deleted, valid_until
  INTO v_quote
  FROM public.quotes
  WHERE public_token = p_public_token
  FOR UPDATE;

  IF NOT FOUND OR COALESCE(v_quote.is_deleted, FALSE) THEN
    RETURN jsonb_build_object('status', 'error', 'message', 'Quote not found');
  END IF;

  IF v_quote.status = 'accepted' THEN
    RETURN jsonb_build_object('status', 'duplicate', 'message', 'Quote already accepted');
  END IF;

  IF v_quote.status = 'expired'
     OR (v_quote.valid_until IS NOT NULL AND v_quote.valid_until < now()) THEN
    RETURN jsonb_build_object('status', 'error', 'message', 'This quote has expired');
  END IF;

  IF v_quote.status NOT IN ('sent', 'opened', 'changes_requested') THEN
    RETURN jsonb_build_object(
      'status', 'error',
      'message', 'Quote cannot be accepted in its current status'
    );
  END IF;

  INSERT INTO public.quote_signatures (quote_id, signatory_name, signatory_email, signature_data)
  VALUES (v_quote.id, p_signatory_name, p_signatory_email, p_signature_data);

  v_invoice_number := 'INV-' || TO_CHAR(NOW(), 'YYYY-MM') || '-' || UPPER(SUBSTR(MD5(NOW()::TEXT), 1, 8));

  INSERT INTO public.invoices (
    user_id, quote_id, invoice_number, client_name, client_email,
    amount, subtotal, gst_rate, gst_amount,
    cgst_rate, cgst_amount, sgst_rate, sgst_amount, igst_rate, igst_amount,
    paid_amount, balance_due, status,
    organization_id
  ) VALUES (
    v_quote.user_id, v_quote.id, v_invoice_number, v_quote.client_name, v_quote.client_email,
    v_quote.total, v_quote.subtotal, v_quote.gst_rate, v_quote.gst_amount,
    COALESCE(v_quote.cgst_rate, 0), COALESCE(v_quote.cgst_amount, 0),
    COALESCE(v_quote.sgst_rate, 0), COALESCE(v_quote.sgst_amount, 0),
    COALESCE(v_quote.igst_rate, 0), COALESCE(v_quote.igst_amount, 0),
    0, v_quote.total, 'pending',
    v_quote.organization_id
  );

  UPDATE public.quotes
  SET status = 'accepted', updated_at = now()
  WHERE id = v_quote.id
    AND status IN ('sent', 'opened', 'changes_requested');

  INSERT INTO public.quote_events (quote_id, event_type, metadata)
  VALUES (v_quote.id, 'accepted', jsonb_build_object(
    'signatory_name', p_signatory_name,
    'invoice_number', v_invoice_number
  ));

  RETURN jsonb_build_object(
    'status', 'accepted',
    'invoice_number', v_invoice_number,
    'quote_id', v_quote.id
  );
END;
$$;
