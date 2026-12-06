import dayjs from "dayjs";
import jalaliday from "jalaliday";
import "dayjs/locale/fa";
import Badge from "../../components/ui/badge/Badge";
import { DownloadIcon } from "../../icons";
import { MediaDisplay, mediaUrl } from "../../utils/adminForm";

dayjs.extend(jalaliday);

type AnswerRow = {
  assessment_form_item_id: number;
  question: string;
  answer: string;
  type: string;
  options: string[];
  is_required: boolean;
  can_show_user: boolean;
  priority: number;
};

type ReservationDetail = {
  date?: string;
  start_time?: string;
  end_time?: string;
  room?: { name?: string } | null;
  therapist?: { full_name?: string; first_name?: string; last_name?: string } | null;
};

type HistoryFile = MediaDisplay & { name?: string; file_name?: string };

export type UserHistoryDetail = {
  id?: number;
  status?: string;
  data?: unknown;
  profile?: MediaDisplay | null;
  user?: { full_name?: string } | null;
  creator?: { name?: string } | null;
  reservation?: ReservationDetail | null;
  assessment_form?: { title?: string } | null;
  files?: HistoryFile[] | null;
};

const STATUS_META: Record<string, { label: string; color: "warning" | "success" | "error" | "light" }> = {
  draft: { label: "پیش‌نویس", color: "warning" },
  completed: { label: "تکمیل شده", color: "success" },
  deleted: { label: "حذف شده", color: "error" },
};

function asBool(value: unknown) {
  return value === true || value === 1 || value === "1";
}

function toFaDigits(value: string) {
  return value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatClock(time?: string) {
  if (!time) return "";
  const [hour, minute] = time.split(":");
  return toFaDigits(`${hour}:${minute}`);
}

function formatReservationDate(value?: string) {
  if (!value) return "";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return value;
  return toFaDigits(parsed.calendar("jalali").locale("fa").format("YYYY/MM/DD"));
}

function therapistName(item?: { full_name?: string; first_name?: string; last_name?: string } | null) {
  if (!item) return "";
  return item.full_name?.trim() || `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim();
}

function mapAnswers(rows: unknown): AnswerRow[] {
  const list = Array.isArray(rows) ? rows : [];
  return [...list]
    .sort((a, b) => Number(a?.priority ?? 0) - Number(b?.priority ?? 0))
    .map((row) => ({
      assessment_form_item_id: Number(row.assessment_form_item_id),
      question: String(row.question ?? ""),
      answer: String(row.answer ?? ""),
      type: String(row.type ?? "descriptive"),
      options: Array.isArray(row.options) ? row.options.map((option: unknown) => String(option)) : [],
      is_required: asBool(row.is_required),
      can_show_user: asBool(row.can_show_user),
      priority: Number(row.priority ?? 0),
    }));
}

function fileHref(file: HistoryFile) {
  return file.url || file.conversions?.lg || file.conversions?.md || file.conversions?.sm || "";
}

function AnswerValue({ item }: { item: AnswerRow }) {
  const answer = item.answer.trim();
  if (!answer) return <span className="text-gray-400">—</span>;

  if (item.type === "multiple_option") {
    const selected = new Set(answer.split("|").filter(Boolean));
    const values = item.options.length ? item.options.filter((option) => selected.has(option)) : [...selected];
    if (values.length === 0) return <span className="text-gray-400">—</span>;
    return (
      <span className="flex flex-wrap gap-1">
        {values.map((value) => (
          <span
            key={value}
            className="rounded bg-gray-100 px-1.5 py-0.5 text-[11px] text-gray-700 dark:bg-white/5 dark:text-gray-300"
          >
            {value}
          </span>
        ))}
      </span>
    );
  }

  return <span className="whitespace-pre-wrap">{answer}</span>;
}

export default function UserHistoryDetailView({ history }: { history: UserHistoryDetail }) {
  const statusMeta = STATUS_META[history.status ?? ""] ?? {
    label: history.status || "نامشخص",
    color: "light" as const,
  };
  const answers = mapAnswers(history.data);
  const files = (history.files ?? []).filter((file) => fileHref(file));
  const profileSrc = history.profile?.url || mediaUrl(history.profile);
  const fullName = history.user?.full_name?.trim() || "—";
  const reservationDate = formatReservationDate(history.reservation?.date);
  const start = formatClock(history.reservation?.start_time);
  const end = formatClock(history.reservation?.end_time);
  const reservationTime = start && end ? `${start} تا ${end}` : start || end;
  const room = history.reservation?.room?.name?.trim() || "";
  const therapist = therapistName(history.reservation?.therapist);

  const meta = [
    history.assessment_form?.title ? { label: "فرم", value: history.assessment_form.title } : null,
    reservationDate || reservationTime
      ? { label: "مراجعه", value: [reservationDate, reservationTime].filter(Boolean).join("، ") }
      : null,
    room ? { label: "اتاق", value: room } : null,
    therapist ? { label: "درمانگر", value: therapist } : null,
    history.creator?.name ? { label: "ثبت‌کننده", value: history.creator.name } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {profileSrc ? (
            <img src={profileSrc} alt={fullName} className="h-8 w-8 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs text-gray-500 dark:bg-white/5">
              {fullName.slice(0, 1)}
            </span>
          )}
          <span className="text-sm font-semibold text-gray-800 dark:text-white/90">{fullName}</span>
          <Badge size="sm" color={statusMeta.color}>
            {statusMeta.label}
          </Badge>
          {meta.map((item) => (
            <span key={item.label} className="text-xs text-gray-600 dark:text-gray-300">
              <span className="text-gray-400">{item.label}: </span>
              {item.value}
            </span>
          ))}
          {files.length > 0 &&
            files.map((file, index) => (
              <a
                key={file.id ?? index}
                href={fileHref(file)}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-500 hover:text-brand-600"
              >
                <DownloadIcon className="size-3.5" />
                {file.name || file.file_name || `فایل ${toFaDigits(String(index + 1))}`}
              </a>
            ))}
        </div>
      </div>

      <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-800 dark:border-gray-800 dark:bg-white/[0.03]">
        {answers.length === 0 ? (
          <p className="px-3 py-3 text-xs text-gray-500">پاسخی ثبت نشده است.</p>
        ) : (
          answers.map((item) => (
            <div key={item.assessment_form_item_id} className="px-3 py-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                  {item.is_required && <span className="text-error-500">* </span>}
                  {item.question}
                </p>
                {item.can_show_user && (
                  <span className="shrink-0 text-[10px] text-red-400/80">به کاربر نمایش داده می‌شود</span>
                )}
              </div>
              <p className="mt-0.5 text-xs leading-5 text-gray-600 dark:text-gray-300">
                <AnswerValue item={item} />
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
