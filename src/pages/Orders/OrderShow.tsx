import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Navigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import jalaliday from "jalaliday";
import "dayjs/locale/fa";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import Badge from "../../components/ui/badge/Badge";
import Button from "../../components/ui/button/Button.tsx";
import ApiRequest, { ApiResponse } from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import useGoBack from "../../hooks/useGoBack";

dayjs.extend(jalaliday);

type BadgeColor = "primary" | "success" | "error" | "warning" | "info" | "light";

type OrderStatus = "wait_for_payment" | "pending" | "paid" | "canceled" | "failed" | "completed";

type OrderUser = {
  first_name?: string | null;
  last_name?: string | null;
  full_name?: string | null;
  mobile?: string | null;
  email?: string | null;
  national_code?: string | null;
};

type OrderAddress = {
  first_name?: string | null;
  last_name?: string | null;
  mobile?: string | null;
  address?: string | null;
  postal_code?: string | null;
  city_name?: string | null;
  province_name?: string | null;
};

type OrderItem = {
  id?: number;
  sellable_id?: number;
  sellable_type?: string;
  quantity?: number;
  amount?: number;
  discount_amount?: number;
  details?: {
    variety?: {
      uuid?: string | null;
      title?: string | null;
      quantity?: number | null;
      is_default?: boolean | null;
    } | null;
  } | null;
  sellable?: {
    title?: string;
    name?: string;
    main_image?: { url?: string | null } | null;
  } | null;
};

type OrderInvoice = {
  id?: number;
  amount?: number;
  status?: string;
  created_at?: string;
};

type OrderPayment = {
  id?: number;
  gateway?: string;
  transaction_id?: string | null;
  amount?: number;
  status?: string;
  tracking_code?: string | null;
  created_at?: string;
};

type OrderDetail = {
  id?: number;
  status?: OrderStatus | { value?: string };
  total_quantity?: number;
  total_discount_amount?: number;
  shipping_amount?: number;
  total_items_amount?: number;
  payable_amount?: number;
  has_product?: boolean;
  address?: OrderAddress | null;
  created_at?: string;
  updated_at?: string;
  user?: OrderUser | null;
  items?: OrderItem[];
  invoices?: OrderInvoice[];
  payments?: OrderPayment[];
};

const ORDER_STATUSES: { value: OrderStatus; label: string; color: BadgeColor }[] = [
  { value: "wait_for_payment", label: "در انتظار پرداخت", color: "warning" },
  { value: "pending", label: "در انتظار تایید", color: "info" },
  { value: "paid", label: "پرداخت شده", color: "success" },
  { value: "canceled", label: "کنسل شده", color: "error" },
  { value: "failed", label: "ناموفق", color: "error" },
  { value: "completed", label: "تکمیل شده", color: "primary" },
];

const INVOICE_STATUS: Record<string, { label: string; color: BadgeColor }> = {
  pending: { label: "در انتظار پرداخت", color: "warning" },
  paid: { label: "پرداخت شده", color: "success" },
  failed: { label: "ناموفق", color: "error" },
};

const SELLABLE_LABELS: Record<string, string> = {
  "App\\Models\\Product": "محصول",
  "App\\Models\\Course": "دوره",
  "App\\Models\\Plan": "پلن",
};

function statusValue(status: OrderDetail["status"]): string {
  if (typeof status === "string") return status;
  if (status && typeof status === "object" && status.value) return String(status.value);
  return "";
}

function statusMeta(status: string) {
  return ORDER_STATUSES.find((item) => item.value === status) ?? { value: status, label: status || "نامشخص", color: "light" as BadgeColor };
}

function toFaDigits(value: string) {
  return value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatMoney(value?: number | string | null) {
  if (value == null || value === "") return "—";
  const amount = Number(value);
  if (Number.isNaN(amount)) return String(value);
  return amount.toLocaleString("fa-IR");
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return value;
  return toFaDigits(parsed.calendar("jalali").locale("fa").format("YYYY/MM/DD HH:mm"));
}

function displayText(value?: string | number | null) {
  if (value == null || value === "") return "—";
  return String(value);
}

function sellableLabel(type?: string) {
  if (!type) return "—";
  return SELLABLE_LABELS[type] ?? type.split("\\").pop() ?? type;
}

function isProductItem(type?: string) {
  return (type ?? "").replace(/^\\+/, "") === "App\\Models\\Product";
}

function itemTitle(item: OrderItem) {
  const title = item.sellable?.title || item.sellable?.name || "آیتم سفارش";
  const varietyTitle = item.details?.variety?.title?.trim();
  if (!varietyTitle) return title;
  return `${title} (${varietyTitle})`;
}

function unwrapOrder(response: ApiResponse): OrderDetail | null {
  const order = response?.data?.order;
  if (order && typeof order === "object") return order as OrderDetail;
  return null;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 text-sm text-gray-800 dark:text-white/90">{value}</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <h3 className="mb-4 text-base font-semibold text-gray-800 dark:text-white/90">{title}</h3>
      {children}
    </section>
  );
}

export default function OrderShow() {
  const allowed = Permission.check(["super_admin"]);
  const goBack = useGoBack();
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState("");
  const [statusChanging, setStatusChanging] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setError("شناسه سفارش پیدا نشد.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await ApiRequest.call(`api/admin/orders/${id}`, "GET", null, null, false, true);
      const nextOrder = unwrapOrder(response);
      if (!nextOrder) {
        setOrder(null);
        setError("اطلاعات سفارش دریافت نشد.");
        return;
      }
      setOrder(nextOrder);
      setDraftStatus(statusValue(nextOrder.status));
    } catch (requestError) {
      console.log(requestError);
      setError("خطا در دریافت سفارش.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!allowed) return;
    loadOrder();
  }, [allowed, loadOrder]);

  const changeStatus = async () => {
    if (!id || statusChanging || !draftStatus) return;
    setStatusChanging(true);
    try {
      const response = await ApiRequest.call(
        `api/admin/orders/${id}/change-status`,
        "PUT",
        { status: draftStatus },
        null,
        true,
        true
      );
      const nextOrder = unwrapOrder(response);
      if (nextOrder) {
        setOrder(nextOrder);
        setDraftStatus(statusValue(nextOrder.status));
      } else if (response.success) {
        await loadOrder();
      }
    } catch (requestError) {
      console.log(requestError);
    } finally {
      setStatusChanging(false);
    }
  };

  if (!allowed) return <Navigate to={ROUTES.home} replace />;

  const currentStatus = statusValue(order?.status);
  const currentMeta = statusMeta(currentStatus);
  const address = order?.address;
  const user = order?.user;

  return (
    <>
      <PageMeta title={order?.id ? `سفارش ${order.id}` : "جزئیات سفارش"} />
      <PageBreadcrumb pageTitle="جزئیات سفارش" onBack={goBack} />

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
          در حال دریافت سفارش...
        </div>
      ) : error || !order ? (
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error || "سفارش پیدا نشد."}
        </div>
      ) : (
        <div className="space-y-6">
          <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                    سفارش {toFaDigits(String(order.id ?? ""))}
                  </h3>
                  <Badge color={currentMeta.color} size="sm">
                    {currentMeta.label}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  ایجاد: {formatDateTime(order.created_at)}
                  <span className="mx-2">·</span>
                  به‌روزرسانی: {formatDateTime(order.updated_at)}
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-end">
                <label className="flex min-w-52 flex-col gap-1 text-xs text-gray-500 dark:text-gray-400">
                  تغییر وضعیت
                  <select
                    className="shadow-theme-xs focus:border-brand-300 focus:ring-brand-500/10 dark:focus:border-brand-800 h-11 appearance-none rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 focus:ring-3 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    value={draftStatus}
                    disabled={statusChanging}
                    onChange={(event) => setDraftStatus(event.target.value)}
                  >
                    {ORDER_STATUSES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <Button size="sm" onClick={changeStatus} disabled={statusChanging || draftStatus === currentStatus}>
                  {statusChanging ? "در حال ذخیره..." : "ثبت وضعیت"}
                </Button>
              </div>
            </div>
          </section>

          <Section title="کاربر">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="نام" value={displayText(user?.first_name)} />
              <Field label="نام خانوادگی" value={displayText(user?.last_name)} />
              <Field label="موبایل" value={displayText(user?.mobile)} />
              <Field label="ایمیل" value={displayText(user?.email)} />
              <Field label="کد ملی" value={displayText(user?.national_code)} />
            </div>
          </Section>

          <Section title="مبالغ">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="تعداد کل" value={formatMoney(order.total_quantity)} />
              <Field label="مبلغ اقلام" value={formatMoney(order.total_items_amount)} />
              <Field label="تخفیف" value={formatMoney(order.total_discount_amount)} />
              <Field label="هزینه ارسال" value={formatMoney(order.shipping_amount)} />
              <Field label="مبلغ قابل پرداخت" value={formatMoney(order.payable_amount)} />
              <Field label="شامل محصول" value={order.has_product ? "بله" : "خیر"} />
            </div>
          </Section>

          <Section title="آدرس ارسال">
            {address ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <Field label="نام" value={displayText(address.first_name)} />
                <Field label="نام خانوادگی" value={displayText(address.last_name)} />
                <Field label="موبایل" value={displayText(address.mobile)} />
                <Field label="استان" value={displayText(address.province_name)} />
                <Field label="شهر" value={displayText(address.city_name)} />
                <Field label="کد پستی" value={displayText(address.postal_code)} />
                <div className="sm:col-span-2 xl:col-span-3">
                  <Field label="آدرس" value={displayText(address.address)} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">آدرسی برای این سفارش ثبت نشده است.</p>
            )}
          </Section>

          <Section title="اقلام سفارش">
            {(order.items ?? []).length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">قلمی ثبت نشده است.</p>
            ) : (
              <div className="space-y-3">
                {(order.items ?? []).map((item) => (
                  <div
                    key={item.id ?? `${item.sellable_type}-${item.sellable_id}`}
                    className="relative grid grid-cols-2 gap-3 overflow-hidden rounded-xl border border-gray-100 p-4 md:grid-cols-3 xl:grid-cols-6 dark:border-gray-800"
                  >
                    {item.sellable?.main_image?.url ? (
                      <img
                        src={item.sellable.main_image.url}
                        alt=""
                        className="pointer-events-none absolute inset-y-0 start-0 z-0 h-full w-36 rounded-s-xl object-cover opacity-80 [mask-image:linear-gradient(to_left,#000_28%,transparent)]"
                      />
                    ) : null}
                    <div className="relative z-10 min-w-0">
                      <Field label="عنوان" value={itemTitle(item)} />
                    </div>
                    <Field label="نوع" value={sellableLabel(item.sellable_type)} />
                    <Field label="شناسه" value={displayText(item.sellable_id)} />
                    {isProductItem(item.sellable_type) ? (
                      <Field label="تعداد" value={toFaDigits(String(item.quantity ?? 1))} />
                    ) : null}
                    <Field label="مبلغ" value={formatMoney(item.amount)} />
                    <Field label="تخفیف" value={formatMoney(item.discount_amount)} />
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="فاکتورها">
            {(order.invoices ?? []).length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">فاکتوری ثبت نشده است.</p>
            ) : (
              <div className="space-y-3">
                {(order.invoices ?? []).map((invoice) => {
                  const invoiceStatus = INVOICE_STATUS[invoice.status ?? ""] ?? {
                    label: invoice.status || "نامشخص",
                    color: "light" as BadgeColor,
                  };
                  return (
                    <div
                      key={invoice.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4 dark:border-gray-800"
                    >
                      <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3">
                        <Field label="شناسه" value={displayText(invoice.id)} />
                        <Field label="مبلغ" value={formatMoney(invoice.amount)} />
                        <Field label="تاریخ" value={formatDateTime(invoice.created_at)} />
                      </div>
                      <Badge color={invoiceStatus.color} size="sm">
                        {invoiceStatus.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          <Section title="پرداخت‌ها">
            {(order.payments ?? []).length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">پرداختی ثبت نشده است.</p>
            ) : (
              <div className="space-y-3">
                {(order.payments ?? []).map((payment) => (
                  <div
                    key={payment.id}
                    className="grid grid-cols-2 gap-3 rounded-xl border border-gray-100 p-4 md:grid-cols-3 xl:grid-cols-6 dark:border-gray-800"
                  >
                    <Field label="شناسه" value={displayText(payment.id)} />
                    <Field label="درگاه" value={displayText(payment.gateway)} />
                    <Field label="مبلغ" value={formatMoney(payment.amount)} />
                    <Field label="وضعیت" value={displayText(payment.status)} />
                    <Field label="شناسه تراکنش" value={displayText(payment.transaction_id)} />
                    <Field label="کد پیگیری" value={displayText(payment.tracking_code)} />
                    <Field label="تاریخ" value={formatDateTime(payment.created_at)} />
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
      )}
    </>
  );
}
