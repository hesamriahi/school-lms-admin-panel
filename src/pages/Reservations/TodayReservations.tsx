import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import jalaliday from "jalaliday";
import "dayjs/locale/fa";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";
import PersianDateTimePicker from "../../components/form/DatePicker/PersianDateTimePicker";
import Badge from "../../components/ui/badge/Badge";
import Button from "../../components/ui/button/Button.tsx";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import { FolderIcon, PlusIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog";
import CreateEditReservation from "./CreateEditReservation";

dayjs.extend(jalaliday);

type ReservationUser = { id?: number; full_name?: string; mobile?: string };
type ReservationRoom = { id?: number; name?: string };
type ReservationItem = {
  id: number;
  start_time?: string;
  end_time?: string;
  status?: string;
  user?: ReservationUser | null;
  room?: ReservationRoom | null;
};
type TherapistColumn = {
  id: number;
  first_name?: string;
  last_name?: string;
  reservations_count?: number;
  reservations?: ReservationItem[];
};

const DAY_OFFSETS = [-2, -1, 0, 1, 2];

const STATUS_META: Record<string, { label: string; color: "info" | "warning" | "success" | "error" | "light" }> = {
  created: { label: "ایجاد شده", color: "info" },
  reserve: { label: "رزرو شده", color: "warning" },
  reserved: { label: "رزرو شده", color: "warning" },
  done: { label: "انجام شده", color: "success" },
  cancelled: { label: "لغو شده", color: "error" },
};

function toFaDigits(value: string) {
  return value.replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function jalali(date: dayjs.Dayjs, format: string) {
  return toFaDigits(date.calendar("jalali").locale("fa").format(format));
}

function tabTitle(offset: number, date: dayjs.Dayjs) {
  if (offset === -2 || offset === 2) return jalali(date, "dddd");
  if (offset === -1) return "دیروز";
  if (offset === 1) return "فردا";
  return "امروز";
}

function formatClock(time?: string) {
  if (!time) return "—";
  const [hour, minute] = time.split(":");
  return toFaDigits(`${hour}:${minute}`);
}

export default function TodayReservations() {
  const navigate = useNavigate();
  const allowed = Permission.check(["super_admin"]);
  const today = dayjs().startOf("day");
  const dayTabs = DAY_OFFSETS.map((offset) => {
    const date = today.add(offset, "day");
    return {
      offset,
      iso: date.format("YYYY-MM-DD"),
      title: tabTitle(offset, date),
      caption: jalali(date, "D MMMM"),
    };
  });

  const [selectedOffset, setSelectedOffset] = useState<number | null>(0);
  const [selectedDate, setSelectedDate] = useState(today.format("YYYY-MM-DD"));
  const [customDateLabel, setCustomDateLabel] = useState<string | null>(null);
  const [therapists, setTherapists] = useState<TherapistColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const loadReservations = useCallback(async (date: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await ApiRequest.call("api/admin/today-reservations", "GET", null, { date }, false, true);
      const rows = response?.data?.therapists;
      setTherapists(Array.isArray(rows) ? rows : []);
      if (!response?.success) setError("جلسات این تاریخ دریافت نشد.");
    } catch (requestError) {
      console.log(requestError);
      setTherapists([]);
      setError("خطا در دریافت جلسات.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    loadReservations(selectedDate);
  }, [allowed, selectedDate, loadReservations]);

  const selectTab = (offset: number, iso: string) => {
    setSelectedOffset(offset);
    setCustomDateLabel(null);
    setSelectedDate(iso);
  };

  const handleCustomDate = (value: string | null) => {
    if (!value) return;
    setSelectedOffset(null);
    setSelectedDate(value);
    setCustomDateLabel(jalali(dayjs(value), "dddd D MMMM YYYY"));
  };

  const openCreate = () => {
    setEditingId(null);
    setModalOpen(true);
  };

  const openEdit = (id: number) => {
    setEditingId(id);
    setModalOpen(true);
  };

  const deleteReservation = () => {
    if (pendingDeleteId == null) return;
    ApiRequest.call(`api/admin/reservations/${pendingDeleteId}`, "DELETE", null, null, true, true).then(
      (response) => {
        if (response?.success) loadReservations(selectedDate);
      }
    );
  };

  if (!allowed) return <Navigate to={ROUTES.home} replace />;

  return (
    <>
      <PageMeta title="نوبت های امروز" />
      <PageBreadcrumb pageTitle="نوبت های امروز" />

      <ComponentCard className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="flex flex-wrap items-center justify-start gap-x-8 gap-y-3 mb-3 border-b border-gray-200 dark:border-gray-800 pb-1">

            <div className="flex items-center gap-1">
              {dayTabs.map((tab) => {
                const active = selectedOffset === tab.offset;
                return (
                  <button
                    key={tab.offset}
                    type="button"
                    onClick={() => selectTab(tab.offset, tab.iso)}
                    className={`min-w-[4.5rem] rounded-xl px-3 py-2 text-center transition ${
                      active
                        ? "bg-brand-50 text-brand-600 ring-1 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30"
                        : "text-gray-400 hover:bg-gray-50 hover:text-gray-600 dark:text-gray-500 dark:hover:bg-white/[0.04] dark:hover:text-gray-300"
                    }`}
                  >
                    <span className="block text-sm font-medium">{tab.title}</span>
                    <span className={`mt-0.5 block text-[11px] ${active ? "opacity-80" : "opacity-70"}`}>{tab.caption}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="success"
                size="sm"
                className="!h-11 !w-11 shrink-0 !rounded-xl !px-0 !py-0"
                onClick={openCreate}
                aria-label="افزودن جلسه"
              >
                <PlusIcon />
              </Button>
              <div className="w-40 shrink-0">
                <PersianDateTimePicker
                  id="today-reservations-date"
                  mode="date"
                  placeholder="انتخاب تاریخ"
                  onChange={handleCustomDate}
                />
              </div>
            </div>
          </div>

          {customDateLabel && (
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{customDateLabel}</p>
          )}

          <div className="mt-3">
            {loading ? (
              <div className="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/[0.02] dark:text-gray-400">
                در حال دریافت جلسات...
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-error-200 bg-error-50 p-6 text-sm text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">
                {error}
              </div>
            ) : therapists.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 px-4 py-10 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
                جلسه‌ای برای این تاریخ ثبت نشده است.
              </div>
            ) : (
              <div className="flex min-w-max items-start gap-2">
                {therapists.map((therapist, index) => {
                  const reservations = therapist.reservations ?? [];
                  const name = `${therapist.first_name ?? ""} ${therapist.last_name ?? ""}`.trim();
                  return (
                    <section
                      key={therapist.id}
                      className={`w-[300px] shrink-0 px-3 border-1 border-gray-200 dark:border-gray-800 py-2 gap-4 rounded-xl  
                        bg-gray-100 dark:bg-gray-800
                        ${index > 0 ? "border-l-0 border-gray-200 dark:border-gray-800" : ""
                      }`}
                    >
                      <div className="mb-1 pb-2 flex items-center gap-2 border-b border-gray-300 dark:border-gray-800">
                        <h3 className="truncate text-sm font-semibold text-gray-800 dark:text-white/90">{name}</h3>
                        <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs text-gray-600 dark:text-gray-300 bg-green-100 dark:bg-green-800 rounded-full">
                          {(therapist.reservations_count ?? reservations.length).toLocaleString("fa-IR")}
                        </span>
                      </div>
                      <div className="flex flex-col gap-3">
                        {reservations.length === 0 ? (
                          <p className="text-xs text-gray-400 dark:text-gray-500">جلسه‌ای نیست</p>
                        ) : (
                          reservations.map((reservation) => {
                            const status = STATUS_META[reservation.status ?? ""] ?? {
                              label: "نامشخص",
                              color: "light" as const,
                            };
                            return (
                              <ComponentCard key={reservation.id} className="shadow-theme-xs">
                                <div className="flex items-start gap-2">
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                                      {reservation.user?.full_name?.trim() || "---------"}
                                    </p>
                                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                      {formatClock(reservation.start_time)} تا {formatClock(reservation.end_time)} - {reservation.room?.name}
                                    </p>
                                    <div className="mt-2">
                                      <Badge size="sm" color={status.color} variant="light">
                                        {status.label}
                                      </Badge>
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 flex-col gap-1">
                                    <button
                                      type="button"
                                      aria-label="ویرایش جلسه"
                                      onClick={() => openEdit(reservation.id)}
                                      className="inline-flex rounded-lg bg-gray-100 p-1 text-gray-500 transition hover:bg-gray-200 hover:text-gray-800 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
                                    >
                                      <TableActionButtonEditIcon />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label="حذف جلسه"
                                      onClick={() => setPendingDeleteId(reservation.id)}
                                      className="inline-flex rounded-lg bg-error-400 p-1 text-white transition hover:bg-error-600 dark:bg-error-500/10 dark:text-error-400 dark:hover:bg-error-500/20"
                                    >
                                      <TableActionButtonDeleteIcon />
                                    </button>
                                    {reservation.user?.id ? (
                                      <button
                                        type="button"
                                        aria-label="پرونده الکترونیک"
                                        onClick={() =>
                                          navigate({
                                            pathname: ROUTES.userHistoryUser.replace(
                                              ":userId",
                                              String(reservation.user?.id)
                                            ),
                                            search: `?reservation_id=${reservation.id}`,
                                          })
                                        }
                                        className="inline-flex rounded-lg bg-brand-500 p-1 text-white transition hover:bg-brand-600"
                                      >
                                        <FolderIcon />
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                              </ComponentCard>
                            );
                          })
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </ComponentCard>

      <CreateEditReservation
        isOpen={modalOpen}
        reservationId={editingId}
        defaultDate={selectedDate}
        onClose={() => setModalOpen(false)}
        onSaved={() => loadReservations(selectedDate)}
      />

      <ConfirmationDialog
        isOpen={pendingDeleteId != null}
        text="این نوبت حذف شود؟"
        confirmText="حذف"
        cancelText="انصراف"
        onClose={() => setPendingDeleteId(null)}
        onConfirm={deleteReservation}
      />
    </>
  );
}
