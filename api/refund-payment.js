const { json, env, requireEnv, authenticatedUser, supabaseRequest: db, requireTossSecret, tossRequest } = require("./_server");
const pg = require("./_nicepay");
const rt = require("./_nicepay-runtime");
const { normalize } = require("../stay-refund-policy");

function marketRefundPercent(transaction, now, windows) {
  const day = String(transaction.pickup_date || "").slice(0, 10);
  const today = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
  const days = (Date.parse(day + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000;
  if (!Number.isFinite(days) || !windows.length || windows.some(window => ![1,3].includes(window))) {
    throw rt.error("MANUAL_REVIEW_REQUIRED", "주문에 적용되는 환불 규정을 고객센터에서 확인해주세요.", 409);
  }
  const results = windows.map(window => days >= window);
  if (results.some(Boolean) && !results.every(Boolean)) {
    throw rt.error("MANUAL_REVIEW_REQUIRED", "상품마다 환불 기준이 달라 고객센터에서 환불액을 확인해드려요.", 409);
  }
  return results[0] ? 100 : 0;
}
function refundPercent(transaction, kind, now = new Date(), draft = {}, windows = []) {
  if (transaction.status === "pending") return 100;
  if (kind === "market") return marketRefundPercent(transaction, now, windows);
  const today = new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
  const day = String(transaction.check_in_date || transaction.event_date || "").slice(0, 10);
  const days = (Date.parse(day + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000;
  if (!Number.isFinite(days)) throw rt.error("INVALID_BOOKING_DATE", "예약 날짜를 확인해주세요.");
  if (draft?.stay_refund_policy_version === "30_15_v1") return days >= 30 ? 100 : days >= 15 ? 50 : 0;
  const policy = normalize(Object.hasOwn(draft || {}, "stay_refund_policy_snapshot")
    ? draft.stay_refund_policy_snapshot : transaction.businesses?.refund_policy);
  const rule = policy?.find(row => days >= row.days);
  if (!rule) throw rt.error("MANUAL_REVIEW_REQUIRED", "예약에 적용되는 숙소 취소·환불 규정은 운영팀 확인이 필요합니다.", 409);
  return rule.percent;
}
async function record(intent, percent, reason, state, response, requestedStatus) {
  return db("/rest/v1/rpc/record_provider_refund", { method: "POST", body: JSON.stringify({ target_provider: intent.provider, target_transaction_kind: intent.kind, target_transaction_id: intent.transaction_id, external_refund_amount: Math.floor(intent.amount * percent / 100), points_refund_amount: Math.floor(Number(intent.points_used || 0) * percent / 100), refund_percent: percent, refund_reason: reason, refund_state: state, provider_response: response, requested_transaction_status: requestedStatus }) });
}
function refundQuote(intent, percent) {
  const paidAmount = Number(intent.amount);
  const cashRefundAmount = Math.floor(paidAmount * percent / 100);
  return { percent, paidAmount, cashRefundAmount,
    deduction: paidAmount - cashRefundAmount,
    pointRefundAmount: Math.floor(Number(intent.points_used || 0) * percent / 100),
    method: intent.payment_method || "",
    provider: intent.provider,
    accountRequired: cashRefundAmount > 0 && intent.payment_method === "VBANK" };
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return json(res, 405, { ok: false });
  let claimedOperation = null; let submitted = false;
  try {
    requireEnv(["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"]);
    const authorization = req.headers.authorization || "";
    const user = await authenticatedUser(authorization);
    if (!user?.id) throw rt.error("LOGIN_REQUIRED", "로그인이 필요합니다.", 401);
    const actor = await rt.profile(user.id);
    const input = await rt.body(req);
    const kind = input.kind; const id = String(input.id || "");
    const action = input.action || "user_cancel";
    if (!["stay", "market"].includes(kind) || !/^[a-f\d-]{36}$/i.test(id) || !["user_cancel", "reject", "cancel"].includes(action)) throw rt.error("INVALID_REQUEST", "취소 요청 정보를 확인해주세요.", 400);
    const table = kind === "stay" ? "reservations" : "market_orders";
    const related = kind === "market" ? "market_order_items(refund_notice_days)" : "businesses(refund_policy)";
    const rows = await db(`/rest/v1/${table}?id=eq.${id}&launch_archived_at=is.null&select=*,${related}&limit=1`);
    const transaction = rows?.[0];
    if (!transaction) throw rt.error("NOT_FOUND", "거래를 찾을 수 없습니다.", 404);
    if (action === "user_cancel") {
      const allowed = transaction.organization_id
        ? await db("/rest/v1/rpc/can_cancel_organization_transaction", { method: "POST", body: JSON.stringify({ target_kind: kind, target_transaction: id, target_user: user.id }) })
        : transaction.customer_id === user.id;
      if (allowed !== true) throw rt.error("FORBIDDEN", transaction.organization_id ? "단체 대표 또는 예약·주문 담당자만 취소할 수 있어요." : "거래를 찾을 수 없습니다.", transaction.organization_id ? 403 : 404);
    } else if (actor.role !== "admin") {
      if (action === "cancel") throw rt.error("FORBIDDEN", "운영자 권한이 필요합니다.", 403);
      const allowed = await db("/rest/v1/rpc/has_business_permission", { method: "POST", headers: { Authorization: authorization }, body: JSON.stringify({ target_business_id: transaction.business_id, permission: "reservations" }) }, env("SUPABASE_PUBLISHABLE_KEY"));
      if (allowed !== true) throw rt.error("FORBIDDEN", "예약 관리 권한이 필요합니다.", 403);
    }
    if (!["pending", "confirmed"].includes(transaction.status)) throw rt.error("TRANSACTION_CLOSED", "이미 종료된 거래입니다.");
    const intents = await db(`/rest/v1/payment_intents?kind=eq.${kind}&transaction_id=eq.${id}&select=*&limit=1`);
    const intent = intents?.[0];
    if (!intent && action !== "user_cancel") {
      await db(`/rest/v1/rpc/${kind === "stay" ? "set_reservation_status" : "set_market_order_status"}`, { method: "POST", headers: { Authorization: authorization }, body: JSON.stringify({ [kind === "stay" ? "target_reservation_id" : "target_order_id"]: id, new_status: action === "reject" ? "rejected" : "cancelled", reason: String(input.reason || "운영팀 취소").slice(0, 200) }) }, env("SUPABASE_PUBLISHABLE_KEY"));
      return json(res, 200, { ok: true, refundStatus: "none", message: "연결된 확정 결제 없이 등록된 거래를 취소했습니다. 수동 수납금은 별도 확인해주세요." });
    }
    if (!intent || !["toss", "nicepay"].includes(intent.provider) || !intent.payment_key) throw rt.error("MANUAL_REVIEW_REQUIRED", "자동 환불할 원결제 내역이 없습니다. 운영팀 확인이 필요합니다.");
    if (intent.status !== "confirmed") throw rt.error("PAYMENT_ALREADY_PROCESSED", "이미 취소 처리된 결제입니다. 원장을 확인해주세요.");
    const windows = (transaction.market_order_items || []).map(item => item.refund_notice_days);
    const percent = action === "user_cancel" ? refundPercent(transaction, kind, new Date(), intent.draft, windows) : 100;
    const requestedStatus = action === "reject" ? "rejected" : "cancelled";
    const reason = rt.truncateEuc(String(input.reason || (action === "reject" ? "판매자 예약 취소" : "예약 취소")), 100);
    const quote = refundQuote(intent, percent);
    const cash = quote.cashRefundAmount;
    if (action === "user_cancel") {
      if (["processing", "required", "failed"].includes(transaction.refund_status)) {
        throw rt.error("REFUND_PENDING", "이미 환불을 확인 중입니다. 이용 내역을 확인해주세요.", 409);
      }
      if (cash && intent.provider === "nicepay" && percent < 100 && env("NICEPAY_PARTIAL_CANCEL_ENABLED") !== "true") {
        throw rt.error("PARTIAL_CANCEL_NOT_ENABLED", "이 예약의 부분 환불은 고객센터에서 도와드려요.");
      }
      if (input.preview === true) return json(res, 200, { ok: true, quote });
      if (input.expected && Object.keys(quote).some(key => quote[key] !== input.expected[key])) {
        return json(res, 409, { ok: false, code: "REFUND_QUOTE_CHANGED", quote });
      }
    }
    if (!cash) {
      await record(intent, percent, reason, "refunded", { status: "NO_EXTERNAL_REFUND" }, requestedStatus);
      return json(res, 200, { ok: true, refundStatus: "refunded", message: quote.pointRefundAmount ? "예약이 취소되어 포인트가 반환되었습니다." : "예약이 취소되었습니다. 취소 규정상 반환되는 금액과 포인트는 없습니다." });
    }
    let request;
    if (intent.provider === "nicepay") {
      if (percent < 100 && env("NICEPAY_PARTIAL_CANCEL_ENABLED") !== "true") throw rt.error("PARTIAL_CANCEL_NOT_ENABLED", "부분 환불은 운영팀에 문의해주세요.");
      const config = pg.merchantConfig(kind);
      request = pg.cancelFields({ provider: "nicepay", mid: intent.provider_merchant_id, tid: intent.payment_key, method: intent.payment_method, status: "paid", originalAmount: intent.amount, remainingAmount: intent.amount }, config, { cancelAmount: cash, cancellationId: `refund-${intent.id}`, reason, refundAccount: input.refundAccount });
    } else requireTossSecret(kind);
    const op = await rt.operation(intent, "refund", `refund-${intent.id}`, cash, pg.sha256(JSON.stringify({ percent, cash, requestedStatus })));
    if (!op.claimed) return json(res, 409, { ok: false, refundStatus: op.operation_state, message: "이미 취소 요청이 있습니다. 중복 환불하지 않고 기존 요청을 확인합니다." });
    claimedOperation = op.operation_id;
    await db(`/rest/v1/payment_provider_operations?id=eq.${op.operation_id}`, { method: "PATCH", body: JSON.stringify({ context: { percent, requestedStatus, actorId: user.id, action } }) });
    await record(intent, percent, reason, "processing", {}, null);
    submitted = true;
    let result; let refundState = "refunded";
    if (intent.provider === "nicepay") {
      result = await rt.nicePost(request);
      const checked = pg.verifyCancellation(result, request, pg.merchantConfig(kind));
      refundState = checked.status === "processing" ? "processing" : "refunded";
      result = rt.receipt(result);
    } else {
      const payment = await tossRequest(`/v1/payments/${encodeURIComponent(intent.payment_key)}`, {}, requireTossSecret(kind));
      if (payment.orderId !== intent.order_id || Number(payment.totalAmount) !== Number(intent.amount)) throw rt.error("PAYMENT_MISMATCH", "원결제 내역이 일치하지 않습니다.");
      result = await tossRequest(`/v1/payments/${encodeURIComponent(intent.payment_key)}/cancel`, { method: "POST", headers: { "Idempotency-Key": `motf-refund-${intent.id}` }, body: JSON.stringify({ cancelReason: reason, cancelAmount: cash, ...(input.refundAccount ? { refundReceiveAccount: { bank: input.refundAccount.bankCode, accountNumber: input.refundAccount.accountNumber, holderName: input.refundAccount.holderName } } : {}) }) }, requireTossSecret(kind));
    }
    await db(`/rest/v1/payment_intents?id=eq.${intent.id}`, { method: "PATCH", body: JSON.stringify({ refund_response: result }) });
    await record(intent, percent, reason, refundState, result, requestedStatus);
    await rt.operationState(op.operation_id, refundState === "refunded" ? "succeeded" : "processing", intent.payment_key, result.ResultCode);
    return json(res, refundState === "refunded" ? 200 : 202, { ok: true, action, refundStatus: refundState, refundPercent: percent, cashRefundAmount: cash, pointRefundAmount: refundState === "refunded" ? Math.floor(Number(intent.points_used || 0) * percent / 100) : 0, message: refundState === "refunded" ? "취소 처리가 완료되었습니다. 환불 반영 시점은 결제수단에 따라 다를 수 있습니다." : "환불이 접수되어 처리 중입니다. 완료 확인 후 예약 상태와 포인트에 반영됩니다." });
  } catch (error) {
    if (claimedOperation) await rt.operationState(claimedOperation, submitted ? "unknown" : "failed").catch(() => {});
    console.error("refund-payment", error.code || "REFUND_ERROR");
    return json(res, error.statusCode || 502, { ok: false, code: error.code || "REFUND_ERROR", message: submitted ? "환불 결과 확인이 필요합니다. 중복 요청하지 말고 운영팀에 문의해주세요." : error.message || "취소 요청을 처리하지 못했습니다." });
  }
};
module.exports.refundPercent = refundPercent;
module.exports.record = record;
module.exports.refundQuote = refundQuote;
