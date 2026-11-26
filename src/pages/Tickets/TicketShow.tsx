import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import Label from "../../components/form/Label.tsx";
import FileInput from "../../components/form/input/FileInput";
import TextArea from "../../components/form/input/TextArea";
import Badge from "../../components/ui/badge/Badge";
import Button from "../../components/ui/button/Button.tsx";
import ApiRequest, { ApiResponse } from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import { MediaDisplay } from "../../utils/adminForm";
import { ArrowRightIcon, DownloadIcon, PaperPlaneIcon } from "../../icons/index.ts";

type TicketStatus = "open" | "in_progress" | "done" | "cancelled" | string;

type TicketMessage = {
  body?: string;
  file?: MediaDisplay | null;
  creator_type?: string;
};

type TicketDetail = {
  title?: string;
  status?: TicketStatus;
  messages?: TicketMessage[];
  course?: { id?: number; title?: string } | null;
  unit?: { title?: string; name?: string } | string | null;
  teacher?: { name?: string } | null;
};

const STATUS_META: Record<string, { label: string; color: "info" | "warning" | "success" | "error" | "light" }> = {
  open: { label: "ثبت شده", color: "info" },
  in_progress: { label: "در حال بررسی", color: "warning" },
  done: { label: "تکمیل شده", color: "success" },
  cancelled: { label: "لغو شده", color: "error" },
};

function fileDownloadUrl(file?: MediaDisplay | null) {
  if (!file) return "";
  return file.url || file.conversions?.lg || file.conversions?.md || file.conversions?.sm || "";
}

function unitLabel(unit: TicketDetail["unit"]) {
  if (!unit) return "";
  if (typeof unit === "string") return unit;
  return unit.title || unit.name || "";
}

function unwrapTicket(response: ApiResponse): TicketDetail | null {
  const data = response?.data;
  if (!data || typeof data !== "object") return null;
  if (data.ticket && typeof data.ticket === "object") return data.ticket as TicketDetail;
  if ("title" in data || "messages" in data || "status" in data) return data as TicketDetail;
  return null;
}

export default function TicketShow() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [statusChanging, setStatusChanging] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadTicket = useCallback(async () => {
    if (!id) {
      setLoading(false);
      setError("شناسه تیکت پیدا نشد.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await ApiRequest.call(`api/admin/tickets/${id}`, "GET");
      const nextTicket = unwrapTicket(response);
      if (!nextTicket) {
        setTicket(null);
        setError("اطلاعات تیکت دریافت نشد.");
        return;
      }
      setTicket(nextTicket);
    } catch (requestError) {
      console.log(requestError);
      setError("خطا در دریافت تیکت.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [ticket?.messages?.length]);

  const status = ticket?.status ?? "";
  const statusMeta = STATUS_META[status] ?? { label: status || "نامشخص", color: "light" as const };
  const canReply = status === "open" || status === "in_progress";
  const canClose = canReply;
  const canReopen = status === "done" || status === "cancelled";

  const changeStatus = async (newStatus: "done" | "cancelled" | "in_progress") => {
    if (!id || statusChanging) return;
    setStatusChanging(true);
    try {
      const response = await ApiRequest.call(
        `api/admin/tickets/${id}/change-status`,
        "PUT",
        { new_status: newStatus },
        null,
        true,
        true
      );
      if (response.success) {
        await loadTicket();
      }
    } catch (requestError) {
      console.log(requestError);
    } finally {
      setStatusChanging(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!id || !canReply || sending || !body.trim()) return;
    setSending(true);
    try {
      const payload: Record<string, unknown> = { body };
      if (file) payload.file = file;
      const response = await ApiRequest.call(
        `api/admin/tickets/${id}/add-message`,
        "PUT",
        payload,
        null,
        true,
        true,
        Boolean(file)
      );
      if (response.success) {
        setBody("");
        setFile(null);
        setFileInputKey((key) => key + 1);
        await loadTicket();
      }
    } catch (requestError) {
      console.log(requestError);
    } finally {
      setSending(false);
    }
  };

  const courseTitle = ticket?.course?.title;
  const teacherName = ticket?.teacher?.name;
  const unitTitle = unitLabel(ticket?.unit);

  return (
    <>
      <PageMeta title={ticket?.title ? `تیکت ${ticket.title}` : "جزئیات تیکت"} />
      <PageBreadcrumb pageTitle="جزئیات تیکت" />

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
          در حال دریافت تیکت...
        </div>
      ) : error || !ticket ? (
        <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
          {error || "تیکت پیدا نشد."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex flex-col gap-4 border-b border-gray-200 p-5 dark:border-gray-800 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/tickets")}
                  aria-label="بازگشت به تیکت‌ها"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white border border-gray-200 dark:border-gray-800"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 12h14" />
                    <path d="m13 6 6 6-6 6" />
                  </svg>
                </button>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{ticket.title}</h3>
                <Badge color={statusMeta.color} size="sm">
                  {statusMeta.label}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
                {courseTitle ? <span>دوره: {courseTitle}</span> : null}
                {teacherName ? <span>مدرس: {teacherName}</span> : null}
                {unitTitle ? <span>فصل: {unitTitle}</span> : null}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {canClose ? (
                <>
                  <Button size="sm" disabled={statusChanging} onClick={() => changeStatus("done")}>
                    بستن تیکت
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={statusChanging}
                    onClick={() => changeStatus("cancelled")}
                  >
                    لغو تیکت
                  </Button>
                </>
              ) : null}
              {canReopen ? (
                <Button size="sm" disabled={statusChanging} onClick={() => changeStatus("in_progress")}>
                  باز کردن تیکت
                </Button>
              ) : null}
            </div>
          </div>

          <div className="max-h-[28rem] space-y-3 overflow-y-auto bg-gray-50 p-5 dark:bg-gray-900/40">
            {(ticket.messages ?? []).length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">هنوز پیامی ثبت نشده است.</p>
            ) : (
              (ticket.messages ?? []).map((message, index) => {
                const downloadUrl = fileDownloadUrl(message.file);
                const isUserMessage = message.creator_type === "App\\Models\\User";

                return (
                  <div
                    key={`${index}-${message.body ?? ""}`}
                    className={`max-w-[70%] rounded-2xl border px-4 py-3 shadow-theme-xs ${
                      isUserMessage
                        ? "mr-auto rounded-bl-md border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10"
                        : "ml-auto rounded-br-md border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
                    }`}
                  >
                    <p className="whitespace-pre-wrap text-sm leading-7 text-gray-800 dark:text-white/90">
                      {message.body}
                    </p>
                    {downloadUrl ? (
                      <a
                        href={downloadUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
                      >
                        <DownloadIcon className="size-4" />
                        دانلود فایل
                      </a>
                    ) : null}
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={sendMessage} className="border-t border-gray-200 p-5 dark:border-gray-800">
            {canReply ? (
              <div className="space-y-3">
                <div>
                  <Label>پیام جدید</Label>
                  <TextArea
                    rows={3}
                    value={body}
                    placeholder="پیام خود را بنویسید"
                    onChange={setBody}
                    disabled={sending}
                  />
                </div>
                <div>
                  <Label>فایل پیوست</Label>
                  <FileInput
                    key={fileInputKey}
                    onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  />
                </div>
                <div className="flex justify-end">
                  <Button size="sm" type="submit" disabled={sending || !body.trim()} startIcon={<PaperPlaneIcon />}>
                    {sending ? "در حال ارسال..." : "ارسال پیام"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-300">
                این تیکت {statusMeta.label} است و امکان ارسال پیام جدید وجود ندارد.
              </div>
            )}
          </form>
        </div>
      )}
    </>
  );
}
