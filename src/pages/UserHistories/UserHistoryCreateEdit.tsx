import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import jalaliday from "jalaliday";
import "dayjs/locale/fa";
import ApiRequest from "../../classes/ApiRequest";
import ToastrNotification from "../../classes/ToastrNotification";
import { Permission } from "../../classes/Permission";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import PageMeta from "../../components/common/PageMeta";
import ComponentCard from "../../components/common/ComponentCard";
import SearchableDropDownList from "../../components/common/SearchableDropDownList";
import PersianDateTimePicker from "../../components/form/DatePicker/PersianDateTimePicker";
import Label from "../../components/form/Label";
import Checkbox from "../../components/form/input/Checkbox";
import FileInput from "../../components/form/input/FileInput";
import Radio from "../../components/form/input/Radio";
import TextArea from "../../components/form/input/TextArea";
import Input from "../../components/form/input/InputField";
import Button from "../../components/ui/button/Button";
import { selectClassName } from "../../utils/adminForm";
import { ROUTES } from "../../routes";

dayjs.extend(jalaliday);

type TherapistOption = { id: number; first_name?: string; last_name?: string; full_name?: string };

type AssessmentFormItem = {
  id: number;
  question?: string;
  type?: string;
  options?: string[];
  priority?: number;
  help_description?: string;
  is_required?: boolean | number;
  can_show_user?: boolean | number;
};

type AssessmentForm = {
  id: number;
  title?: string;
  description?: string;
  items?: AssessmentFormItem[];
};

type UserSummary = { id: number; full_name?: string; mobile?: string };

type ReservationDetail = {
  id: number;
  start_time?: string;
  end_time?: string;
  date?: string;
  room?: { name?: string } | null;
  therapist?: { full_name?: string; first_name?: string; last_name?: string } | null;
  user?: UserSummary | null;
};

type AnswerDraft = {
  assessment_form_item_id: number;
  question: string;
  answer: string;
  type: string;
  options: string[];
  is_required: boolean;
  can_show_user: boolean;
  priority: number;
  help_description: string;
};

type HistoryFile = { id?: number; url?: string; name?: string; file_name?: string };
type Creator = { id?: number; name?: string; mobile?: string };

const STATUS_OPTIONS = [
  { value: "draft", label: "پیش‌نویس" },
  { value: "completed", label: "تکمیل شده" },
  { value: "deleted", label: "حذف شده" },
];

function asBool(value: unknown) {
  return value === true || value === 1 || value === "1";
}

function toFaDigits(value: string) {
  return value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatClock(time?: string) {
  if (!time) return "—";
  const [hour, minute] = time.split(":");
  return toFaDigits(`${hour}:${minute}`);
}

function formatReservationDate(value?: string) {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return value;
  return toFaDigits(parsed.calendar("jalali").locale("fa").format("YYYY/MM/DD"));
}

function therapistName(item?: { full_name?: string; first_name?: string; last_name?: string } | null) {
  if (!item) return "—";
  return item.full_name?.trim() || `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim() || "—";
}

function toUser(raw: unknown): UserSummary | null {
  if (!raw || typeof raw !== "object") return null;
  const user = raw as UserSummary;
  if (user.id == null) return null;
  return { id: Number(user.id), full_name: user.full_name, mobile: user.mobile };
}

function rowsFromResponse(response: { data?: Record<string, unknown> } | null | undefined, keys: string[]) {
  const data = response?.data;
  if (!data) return [];
  for (const key of keys) {
    const block = data[key];
    if (Array.isArray(block)) return block;
    if (block && typeof block === "object" && Array.isArray((block as { data?: unknown[] }).data)) {
      return (block as { data: unknown[] }).data;
    }
  }
  return [];
}

function formFromResponse(response: { data?: Record<string, unknown> } | null | undefined): AssessmentForm | null {
  const data = response?.data;
  if (!data) return null;
  const nested = (data.assessmentForm ?? data.assessment_form ?? data.form) as AssessmentForm | undefined;
  if (nested && (nested.id != null || nested.title || nested.items)) return nested;
  if (data.title || data.items) return data as AssessmentForm;
  return null;
}

function mapFormItems(items: AssessmentFormItem[] | undefined): AnswerDraft[] {
  return [...(items ?? [])]
    .sort((a, b) => Number(a.priority ?? 0) - Number(b.priority ?? 0))
    .map((item) => ({
      assessment_form_item_id: Number(item.id),
      question: String(item.question ?? ""),
      answer: "",
      type: String(item.type ?? "descriptive"),
      options: Array.isArray(item.options) ? item.options.map((option) => String(option)) : [],
      is_required: asBool(item.is_required),
      can_show_user: asBool(item.can_show_user),
      priority: Number(item.priority ?? 0),
      help_description: String(item.help_description ?? ""),
    }));
}

function mapHistoryAnswers(rows: unknown, formItems: AssessmentFormItem[] | undefined): AnswerDraft[] {
  const helpById = new Map((formItems ?? []).map((item) => [Number(item.id), String(item.help_description ?? "")]));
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
      help_description: helpById.get(Number(row.assessment_form_item_id)) ?? "",
    }));
}

function AnswerFields({ item, onChange }: { item: AnswerDraft; onChange: (answer: string) => void }) {
  if (item.type === "multiple_option") {
    const selected = new Set(item.answer.split("|").filter(Boolean));
    return (
      <div className="flex flex-col gap-2">
        {item.options.map((option, index) => (
          <Checkbox
            key={`${item.assessment_form_item_id}-${index}`}
            label={option}
            checked={selected.has(option)}
            onChange={(checked) => {
              const next = new Set(selected);
              if (checked) next.add(option);
              else next.delete(option);
              onChange(item.options.filter((value) => next.has(value)).join("|"));
            }}
          />
        ))}
      </div>
    );
  }

  if (item.type === "two_option" || item.type === "four_option") {
    return (
      <div className="flex flex-col gap-2">
        {item.options.map((option, index) => (
          <Radio
            key={`${item.assessment_form_item_id}-${index}`}
            id={`answer-${item.assessment_form_item_id}-${index}`}
            name={`answer-${item.assessment_form_item_id}`}
            value={option}
            label={option}
            checked={item.answer === option}
            onChange={onChange}
          />
        ))}
      </div>
    );
  }

  return <TextArea rows={4} placeholder="پاسخ" value={item.answer} onChange={onChange} />;
}

export default function UserHistoryCreateEdit() {
  const { id: historyId } = useParams();
  const isEdit = Boolean(historyId);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const therapists = useSelector(
    (state: { homeSlice: { therapists?: TherapistOption[] } }) => state.homeSlice.therapists ?? []
  );

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [forms, setForms] = useState<AssessmentForm[]>([]);
  const [formQuery, setFormQuery] = useState("");
  const [formsLoading, setFormsLoading] = useState(false);
  const [assessmentForm, setAssessmentForm] = useState<AssessmentForm | null>(null);
  const [answers, setAnswers] = useState<AnswerDraft[]>([]);
  const [reservation, setReservation] = useState<ReservationDetail | null>(null);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [creator, setCreator] = useState<Creator | null>(null);
  const [status, setStatus] = useState("draft");
  const [files, setFiles] = useState<File[]>([]);
  const [existingFiles, setExistingFiles] = useState<HistoryFile[]>([]);
  const [reservationDate, setReservationDate] = useState(dayjs().format("YYYY-MM-DD"));
  const [therapistFilter, setTherapistFilter] = useState("");
  const [dayReservations, setDayReservations] = useState<ReservationDetail[]>([]);
  const [reservationsLoading, setReservationsLoading] = useState(false);

  const allowed = Permission.check(["super_admin"]);

  const writeParams = useCallback(
    (next: { assessment_form_id?: number | null; reservation_id?: number | null; user_id?: number | null }) => {
      if (isEdit) return;
      setSearchParams(
        (current) => {
          const params = new URLSearchParams(current);
          (Object.keys(next) as (keyof typeof next)[]).forEach((key) => {
            const value = next[key];
            if (value == null) params.delete(key);
            else params.set(key, String(value));
          });
          return params;
        },
        { replace: true }
      );
    },
    [isEdit, setSearchParams]
  );

  const loadForms = useCallback(async () => {
    setFormsLoading(true);
    try {
      const response = await ApiRequest.call("api/admin/assessment-forms/all", "GET", null, null, false, true);
      setForms(rowsFromResponse(response, ["assessmentForms", "assessment_forms", "forms"]) as AssessmentForm[]);
    } catch (error) {
      console.log(error);
      setForms([]);
    } finally {
      setFormsLoading(false);
    }
  }, []);

  const applyCreateContext = useCallback((response: { data?: Record<string, unknown> } | null | undefined) => {
    const form = formFromResponse(response);
    if (form?.items) {
      setAssessmentForm(form);
      setAnswers(mapFormItems(form.items));
    } else if (form) {
      setAssessmentForm(form);
    }
    const nextReservation = response?.data?.reservation as ReservationDetail | null | undefined;
    if (nextReservation) setReservation(nextReservation);
    const nextUser = toUser(response?.data?.user) ?? toUser(nextReservation?.user);
    if (nextUser) setUser(nextUser);
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        if (isEdit) {
          const response = await ApiRequest.call(`api/admin/user-histories/${historyId}`, "GET", null, null, false, true);
          if (!active) return;
          const history = response?.data?.userHistory;
          const form = (history?.assessment_form ?? null) as AssessmentForm | null;
          setAssessmentForm(form);
          setAnswers(mapHistoryAnswers(history?.data, form?.items));
          setReservation((history?.reservation ?? null) as ReservationDetail | null);
          setUser(toUser(history?.user));
          setCreator((history?.creator ?? null) as Creator | null);
          setStatus(history?.status || "draft");
          setExistingFiles(Array.isArray(history?.files) ? history.files : []);
          return;
        }

        const assessmentFormId = searchParams.get("assessment_form_id");
        const reservationId = searchParams.get("reservation_id");
        const userId = searchParams.get("user_id");
        if (!assessmentFormId) await loadForms();
        if (assessmentFormId || reservationId || userId) {
          const query: Record<string, string> = {};
          if (assessmentFormId) query.assessment_form_id = assessmentFormId;
          if (reservationId) query.reservation_id = reservationId;
          if (userId) query.user_id = userId;
          const response = await ApiRequest.call("api/admin/user-histories/create", "GET", null, query, false, true);
          if (!active) return;
          applyCreateContext(response);
        }
      } catch (error) {
        console.log(error);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
    // Route params are read once. Later selection updates state directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, isEdit, historyId]);

  useEffect(() => {
    if (!allowed || loading || reservation) return;
    let active = true;
    const loadReservations = async () => {
      setReservationsLoading(true);
      try {
        const query: Record<string, string> = { date: reservationDate };
        if (therapistFilter) query.therapist_id = therapistFilter;
        const response = await ApiRequest.call("api/admin/reservations", "GET", null, query, false, true);
        if (!active) return;
        setDayReservations(rowsFromResponse(response, ["reservations"]) as ReservationDetail[]);
      } catch (error) {
        console.log(error);
        if (active) setDayReservations([]);
      } finally {
        if (active) setReservationsLoading(false);
      }
    };
    loadReservations();
    return () => {
      active = false;
    };
  }, [allowed, loading, reservation, reservationDate, therapistFilter]);

  const selectForm = async (formId: number) => {
    try {
      const query: Record<string, string | number> = { assessment_form_id: formId };
      if (reservation?.id) query.reservation_id = reservation.id;
      if (user?.id) query.user_id = user.id;
      const response = await ApiRequest.call("api/admin/user-histories/create", "GET", null, query, false, true);
      const form = formFromResponse(response);
      if (!form) {
        ToastrNotification.error("جزئیات فرم دریافت نشد");
        return;
      }
      applyCreateContext(response);
      writeParams({ assessment_form_id: form.id ?? formId });
    } catch (error) {
      console.log(error);
    }
  };

  const clearForm = () => {
    setAssessmentForm(null);
    setAnswers([]);
    writeParams({ assessment_form_id: null });
    if (forms.length === 0) loadForms();
  };

  const selectReservation = async (item: ReservationDetail) => {
    setReservation(item);
    const embeddedUser = toUser(item.user);
    if (embeddedUser) setUser(embeddedUser);
    writeParams({ reservation_id: item.id, user_id: embeddedUser?.id ?? user?.id ?? null });
    try {
      const query: Record<string, string | number> = { reservation_id: item.id };
      if (assessmentForm?.id) query.assessment_form_id = assessmentForm.id;
      const userId = embeddedUser?.id ?? user?.id;
      if (userId) query.user_id = userId;
      const response = await ApiRequest.call("api/admin/user-histories/create", "GET", null, query, false, true);
      if (response?.data?.reservation) setReservation(response.data.reservation as ReservationDetail);
      const nextUser = toUser(response?.data?.user) ?? toUser((response?.data?.reservation as ReservationDetail | undefined)?.user);
      if (nextUser) {
        setUser(nextUser);
        writeParams({ reservation_id: item.id, user_id: nextUser.id });
      }
    } catch (error) {
      console.log(error);
    }
  };

  const clearReservation = () => {
    setReservation(null);
    writeParams({ reservation_id: null });
  };

  const selectUser = async (option: { value: string | number; label: string; mobile?: string } | null) => {
    if (!option) {
      setUser(null);
      writeParams({ user_id: null });
      return;
    }
    const picked = { id: Number(option.value), full_name: option.label, mobile: option.mobile };
    setUser(picked);
    writeParams({ user_id: picked.id });
    try {
      const query: Record<string, string | number> = { user_id: picked.id };
      if (assessmentForm?.id) query.assessment_form_id = assessmentForm.id;
      if (reservation?.id) query.reservation_id = reservation.id;
      const response = await ApiRequest.call("api/admin/user-histories/create", "GET", null, query, false, true);
      const nextUser = toUser(response?.data?.user);
      if (nextUser) setUser(nextUser);
    } catch (error) {
      console.log(error);
    }
  };

  const clearUser = () => {
    setUser(null);
    writeParams({ user_id: null });
  };

  const handleSubmit = async () => {
    if (!assessmentForm?.id) {
      ToastrNotification.error("فرم ارزیابی را انتخاب کنید");
      return;
    }
    if (!user?.id) {
      ToastrNotification.error("کاربر را انتخاب کنید");
      return;
    }
    const missing = answers.find((item) => item.is_required && !item.answer.trim());
    if (missing) {
      ToastrNotification.error(`پاسخ سوال «${missing.question}» الزامی است`);
      return;
    }

    const data = answers.map((item) => ({
      assessment_form_item_id: item.assessment_form_item_id,
      question: item.question,
      answer: item.answer,
      type: item.type,
      options: item.options,
      is_required: item.is_required,
      can_show_user: item.can_show_user,
      priority: item.priority,
    }));

    setSubmitting(true);
    try {
      const hasFiles = files.length > 0;
      const payload: Record<string, unknown> = {
        user_id: user.id,
        reservation_id: reservation?.id ?? (hasFiles ? "" : null),
        assessment_form_id: assessmentForm.id,
        status,
      };

      if (hasFiles) {
        data.forEach((item, index) => {
          payload[`data[${index}][assessment_form_item_id]`] = item.assessment_form_item_id;
          payload[`data[${index}][question]`] = item.question;
          payload[`data[${index}][answer]`] = item.answer;
          payload[`data[${index}][type]`] = item.type;
          payload[`data[${index}][is_required]`] = item.is_required ? 1 : 0;
          payload[`data[${index}][can_show_user]`] = item.can_show_user ? 1 : 0;
          payload[`data[${index}][priority]`] = item.priority;
          if (item.options.length) payload[`data[${index}][options][]`] = item.options;
        });
        payload["files[]"] = files;
        if (isEdit) payload._method = "PUT";
      } else {
        payload.data = data;
      }

      const response = await ApiRequest.call(
        isEdit ? `api/admin/user-history/${historyId}` : "api/admin/user-histories",
        isEdit && !hasFiles ? "PUT" : "POST",
        payload,
        null,
        true,
        true,
        hasFiles
      );
      if (response.success) navigate(ROUTES.todayReservations);
    } catch (error) {
      console.log(error);
    } finally {
      setSubmitting(false);
    }
  };

  if (!allowed) return <Navigate to={ROUTES.home} replace />;

  const filteredForms = forms.filter((form) =>
    (form.title ?? "").toLowerCase().includes(formQuery.trim().toLowerCase())
  );

  return (
    <>
      <PageMeta title={isEdit ? "ویرایش پرونده الکترونیک" : "پرونده الکترونیک"} />
      <PageBreadcrumb pageTitle={isEdit ? "ویرایش پرونده الکترونیک" : "پرونده الکترونیک"} />

      {loading ? (
        <ComponentCard>
          <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">در حال دریافت اطلاعات...</p>
        </ComponentCard>
      ) : (
        <div className="space-y-4">
          <ComponentCard title="فرم ارزیابی">
            {assessmentForm ? (
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
                    فرم {assessmentForm.title}
                  </h3>
                  {assessmentForm.description && (
                    <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{assessmentForm.description}</p>
                  )}
                </div>
                <Button size="sm" variant="outline" onClick={clearForm}>
                  لغو انتخاب
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <Input
                  placeholder="جستجوی نام فرم"
                  value={formQuery}
                  onChange={(event) => setFormQuery(event.target.value)}
                />
                {formsLoading ? (
                  <p className="text-sm text-gray-500">در حال دریافت فرم‌ها...</p>
                ) : filteredForms.length === 0 ? (
                  <p className="text-sm text-gray-500">فرمی پیدا نشد.</p>
                ) : (
                  <div className="max-h-80 overflow-auto rounded-xl border border-gray-200 p-3 dark:border-gray-800">
                    <div className="flex min-w-max gap-3">
                      {filteredForms.map((form) => (
                        <button
                          key={form.id}
                          type="button"
                          onClick={() => selectForm(form.id)}
                          className="w-64 shrink-0 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-right transition hover:border-brand-300 hover:bg-white dark:border-gray-800 dark:bg-white/[0.03] dark:hover:border-brand-500/40"
                        >
                          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{form.title}</p>
                          {form.description && (
                            <p className="mt-2 line-clamp-4 text-xs text-gray-500 dark:text-gray-400">{form.description}</p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </ComponentCard>

          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <ComponentCard title="نوبت">
            {reservation ? (
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                  <p>تاریخ: {formatReservationDate(reservation.date)}</p>
                  <p>
                    ساعت: {formatClock(reservation.start_time)} تا {formatClock(reservation.end_time)}
                  </p>
                  <p>اتاق: {reservation.room?.name || "—"}</p>
                  <p>درمانگر: {therapistName(reservation.therapist)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={clearReservation}>
                  لغو انتخاب
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <Label htmlFor="user-history-reservation-date">تاریخ</Label>
                    <PersianDateTimePicker
                      key={reservationDate}
                      id="user-history-reservation-date"
                      mode="date"
                      placeholder="انتخاب تاریخ"
                      defaultValue={reservationDate}
                      onChange={(value) => {
                        if (value) setReservationDate(value);
                      }}
                    />
                  </div>
                  <div>
                    <Label htmlFor="user-history-therapist">درمانگر</Label>
                    <select
                      id="user-history-therapist"
                      className={selectClassName}
                      value={therapistFilter}
                      onChange={(event) => setTherapistFilter(event.target.value)}
                    >
                      <option value="">همه درمانگرها</option>
                      {therapists.map((therapist) => (
                        <option key={therapist.id} value={String(therapist.id)}>
                          {therapistName(therapist)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {reservationsLoading ? (
                  <p className="text-sm text-gray-500">در حال دریافت نوبت‌ها...</p>
                ) : dayReservations.length === 0 ? (
                  <p className="text-sm text-gray-500">نوبتی برای این تاریخ نیست.</p>
                ) : (
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {dayReservations.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectReservation(item)}
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-right text-sm transition hover:border-brand-300 dark:border-gray-800 dark:hover:border-brand-500/40"
                      >
                        <span className="block font-medium text-gray-800 dark:text-white/90">
                          {item.user?.full_name?.trim() || "بدون کاربر"} - {therapistName(item.therapist)}
                        </span>
                        <span className="mt-1 block text-xs text-gray-500">
                          {formatReservationDate(item.date)}، {formatClock(item.start_time)} تا {formatClock(item.end_time)}،{" "}
                          {item.room?.name || "بدون اتاق"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </ComponentCard>

          <ComponentCard title="کاربر">
            {user ? (
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                  <p>نام: {user.full_name?.trim() || "—"}</p>
                  <p>موبایل: {user.mobile || "—"}</p>
                </div>
                <Button size="sm" variant="outline" onClick={clearUser}>
                  لغو انتخاب
                </Button>
              </div>
            ) : (
              <SearchableDropDownList
                key="user-history-user-search"
                apiUrl="api/admin/users/search"
                searchParamName="search"
                dataPath="data.users"
                valueKey="id"
                labelKey="full_name"
                placeholder="جستجوی کاربر"
                debounceDelay={500}
                onChange={selectUser}
                minSearchLength={1}
              />
            )}
          </ComponentCard>
          </div>

          {isEdit && creator && (
            <ComponentCard title="ثبت‌کننده">
              <div className="space-y-1 text-sm text-gray-700 dark:text-gray-300">
                <p>نام: {creator.name || "—"}</p>
                <p>موبایل: {creator.mobile || "—"}</p>
              </div>
            </ComponentCard>
          )}

          <ComponentCard title="اطلاعات پرونده">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="user-history-status">وضعیت</Label>
                <select
                  id="user-history-status"
                  className={selectClassName}
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>فایل‌های پیوست فرم (اختیاری)</Label>
                <FileInput
                  multiple
                  onChange={(event) => {
                    const picked = event.target.files ? Array.from(event.target.files) : [];
                    setFiles((current) => [...current, ...picked]);
                    event.target.value = "";
                  }}
                />
                {files.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-gray-600 dark:text-gray-300">
                    {files.map((file, index) => (
                      <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2">
                        <span className="truncate">{file.name}</span>
                        <button
                          type="button"
                          className="text-error-500"
                          onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                        >
                          حذف
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {existingFiles.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-gray-500">
                    {existingFiles.map((file, index) => (
                      <li key={file.id ?? index}>
                        {file.url ? (
                          <a href={file.url} target="_blank" rel="noreferrer" className="text-brand-500">
                            {file.name || file.file_name || file.url}
                          </a>
                        ) : (
                          file.name || file.file_name || `فایل ${index + 1}`
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </ComponentCard>

          {answers.map((item) => (
            <ComponentCard key={item.assessment_form_item_id}>
              <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                {item.is_required && <span className="text-error-500">*</span>} {item.question}
              </p>
              {item.help_description && (
                <p className="text-xs text-gray-500 dark:text-gray-400">{item.help_description}</p>
              )}
              <AnswerFields
                item={item}
                onChange={(answer) =>
                  setAnswers((current) =>
                    current.map((row) =>
                      row.assessment_form_item_id === item.assessment_form_item_id ? { ...row, answer } : row
                    )
                  )
                }
              />
              {item.can_show_user && (
                <p className="text-xs text-red-400/80">پاسخ این سوال به کاربر نمایش داده می‌شود.</p>
              )}
            </ComponentCard>
          ))}

          <div className="flex justify-end">
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? "در حال ثبت..." : "ثبت"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
