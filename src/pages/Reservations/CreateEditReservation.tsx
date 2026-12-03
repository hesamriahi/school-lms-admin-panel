import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import dayjs from "dayjs";
import ApiRequest from "../../classes/ApiRequest";
import PersianDateTimePicker from "../../components/form/DatePicker/PersianDateTimePicker";
import Label from "../../components/form/Label";
import Select from "../../components/form/Select";
import Input from "../../components/form/input/InputField";
import SearchableDropDownList from "../../components/common/SearchableDropDownList";
import Button from "../../components/ui/button/Button";
import { Modal } from "../../components/ui/modal";

type RoomOption = { id: number; name?: string };

type ReservationDetail = {
  id: number;
  room_id?: number;
  therapist_id?: number;
  user_id?: number;
  start_time?: string;
  end_time?: string;
  date?: string;
  price?: number;
  priority?: number;
  status?: string;
  therapist?: { id: number; first_name?: string; last_name?: string } | null;
  user?: { id: number; full_name?: string } | null;
};

const STATUS_OPTIONS = [
  { value: "created", label: "ایجاد شده" },
  { value: "reserved", label: "رزرو شده" },
  { value: "done", label: "انجام شده" },
  { value: "cancelled", label: "لغو شده" },
];

function clockValue(time?: string) {
  if (!time) return "";
  const match = time.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return time;
  const [, hour, minute, second = "00"] = match;
  return `${hour.padStart(2, "0")}:${minute}:${second}`;
}

function dateValue(value?: string) {
  if (!value) return "";
  const parsed = dayjs(value);
  return parsed.isValid() ? parsed.format("YYYY-MM-DD") : value.slice(0, 10);
}

function normalizeStatus(status?: string) {
  if (status === "reserve") return "reserved";
  if (STATUS_OPTIONS.some((option) => option.value === status)) return status as string;
  return "created";
}

function therapistLabel(item: { first_name?: string; last_name?: string; full_name?: string }) {
  if (item.full_name) return item.full_name.trim();
  return `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim();
}

type Props = {
  isOpen: boolean;
  reservationId: number | null;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
};

export default function CreateEditReservation({
  isOpen,
  reservationId,
  defaultDate,
  onClose,
  onSaved,
}: Props) {
  const rooms = useSelector((state: { homeSlice: { rooms?: RoomOption[] } }) => state.homeSlice.rooms ?? []);
  const isEdit = reservationId !== null;
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [therapistId, setTherapistId] = useState<number | null>(null);
  const [therapistOption, setTherapistOption] = useState<{ value: number; label: string } | null>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [userOption, setUserOption] = useState<{ value: number; label: string } | null>(null);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [price, setPrice] = useState("");
  const [priority, setPriority] = useState("1");
  const [status, setStatus] = useState("created");

  const formatTherapistLabel = useCallback(
    (item: { first_name?: string; last_name?: string; full_name?: string }) => therapistLabel(item),
    []
  );

  const resetCreate = useCallback(() => {
    setRoomId("");
    setTherapistId(null);
    setTherapistOption(null);
    setUserId(null);
    setUserOption(null);
    setStartTime("");
    setEndTime("");
    setDate(defaultDate);
    setPrice("");
    setPriority("1");
    setStatus("created");
  }, [defaultDate]);

  useEffect(() => {
    if (!isOpen) return;
    if (!isEdit) {
      resetCreate();
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    ApiRequest.call(`api/admin/reservations/${reservationId}`, "GET")
      .then((response) => {
        if (!active) return;
        const reservation = response?.data?.reservation as ReservationDetail | undefined;
        if (!reservation) return;
        setRoomId(reservation.room_id ? String(reservation.room_id) : "");
        setTherapistId(reservation.therapist_id ?? reservation.therapist?.id ?? null);
        setTherapistOption(
          reservation.therapist
            ? { value: reservation.therapist.id, label: therapistLabel(reservation.therapist) }
            : null
        );
        setUserId(reservation.user_id ?? reservation.user?.id ?? null);
        setUserOption(
          reservation.user
            ? { value: reservation.user.id, label: reservation.user.full_name?.trim() || String(reservation.user.id) }
            : null
        );
        setStartTime(clockValue(reservation.start_time));
        setEndTime(clockValue(reservation.end_time));
        setDate(dateValue(reservation.date));
        setPrice(reservation.price === undefined || reservation.price === null ? "" : String(reservation.price));
        setPriority(reservation.priority === undefined || reservation.priority === null ? "1" : String(reservation.priority));
        setStatus(normalizeStatus(reservation.status));
      })
      .catch((error) => {
        console.log(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, isEdit, reservationId, resetCreate]);

  const closeModal = () => {
    if (isSubmitting) return;
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting || loading) return;
    setIsSubmitting(true);
    try {
      const payload = {
        room_id: Number(roomId),
        therapist_id: therapistId,
        user_id: userId,
        start_time: startTime,
        end_time: endTime,
        date,
        price: Number(price),
        priority: priority === "" ? 1 : Number(priority),
        status,
      };
      const response = await ApiRequest.call(
        isEdit ? `api/admin/reservations/${reservationId}` : "api/admin/reservations",
        isEdit ? "PUT" : "POST",
        payload,
        null,
        true,
        true
      );
      if (response.success) {
        onClose();
        onSaved();
      }
    } catch (error) {
      console.log(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const roomOptions = (Array.isArray(rooms) ? rooms : []).map((room) => ({
    value: String(room.id),
    label: room.name || `اتاق ${room.id}`,
  }));

  return (
    <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-w-3xl" showCloseButton>
      <div className="w-full rounded-3xl bg-white p-4 lg:p-8 dark:bg-gray-900">
        <div className="px-2">
          <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
            {isEdit ? "ویرایش جلسه" : "جلسه جدید"}
          </h4>
          <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
            اتاق، درمانگر، کاربر و زمان جلسه را مشخص کنید.
          </p>
        </div>

        {loading ? (
          <div className="px-2 py-10 text-center text-sm text-gray-500 dark:text-gray-400">در حال دریافت جلسه...</div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 px-2 sm:grid-cols-2">
            <div>
              <Label>اتاق</Label>
              <Select
                key={`room-${reservationId ?? "new"}-${roomId}`}
                options={roomOptions}
                placeholder="اتاق را انتخاب کنید"
                defaultValue={roomId}
                onChange={setRoomId}
              />
            </div>
            <div>
              <Label>وضعیت</Label>
              <Select
                key={`status-${reservationId ?? "new"}-${status}`}
                options={STATUS_OPTIONS}
                placeholder="وضعیت"
                defaultValue={status}
                onChange={setStatus}
              />
            </div>
            <div>
              <SearchableDropDownList
                key={`therapist-${reservationId ?? "new"}-${therapistOption?.value ?? "empty"}`}
                apiUrl="api/admin/therapist-search"
                searchParamName="q"
                dataPath="data.therapists"
                label="درمانگر"
                placeholder="نام درمانگر را جستجو کنید"
                getLabel={formatTherapistLabel}
                defaultValue={therapistOption}
                onChange={(option) => setTherapistId(option ? Number(option.value) : null)}
              />
            </div>
            <div>
              <SearchableDropDownList
                key={`user-${reservationId ?? "new"}-${userOption?.value ?? "empty"}`}
                apiUrl="api/admin/user-search"
                searchParamName="q"
                dataPath="data.users"
                labelKey="full_name"
                label="کاربر"
                placeholder="نام یا موبایل کاربر را جستجو کنید"
                defaultValue={userOption}
                onChange={(option) => setUserId(option ? Number(option.value) : null)}
              />
            </div>
            <div>
              <Label htmlFor="reservation-start">ساعت شروع</Label>
              <PersianDateTimePicker
                key={`start-${reservationId ?? "new"}`}
                id="reservation-start"
                mode="time"
                defaultValue={startTime || undefined}
                placeholder="ساعت شروع"
                onChange={(value) => setStartTime(value ?? "")}
              />
              {/* <Input id="reservation-start" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /> */}
            </div>
            <div>
              <Label htmlFor="reservation-end">ساعت پایان</Label>
              <PersianDateTimePicker
                key={`end-${reservationId ?? "new"}`}
                id="reservation-end"
                mode="time"
                defaultValue={endTime || undefined}
                placeholder="ساعت پایان"
                onChange={(value) => setEndTime(value ?? "")}
              />
            </div>
            <div>
              <Label htmlFor="reservation-date">تاریخ</Label>
              <PersianDateTimePicker
                key={`date-${reservationId ?? "new"}-${date}`}
                id="reservation-date"
                mode="date"
                defaultValue={date || undefined}
                placeholder="تاریخ جلسه"
                onChange={(value) => setDate(value ?? "")}
              />
            </div>
            <div>
              <Label htmlFor="reservation-price">مبلغ</Label>
              <Input
                id="reservation-price"
                type="text"
                numberFormat
                value={price}
                placeholder="مبلغ جلسه"
                onChange={(event) => setPrice(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="reservation-priority">اولویت</Label>
              <Input
                id="reservation-priority"
                type="number"
                value={priority}
                placeholder="۱"
                onChange={(event) => setPriority(event.target.value)}
              />
            </div>
            <div className="mt-2 flex items-center justify-end gap-3 sm:col-span-2">
              <Button variant="outline" size="sm" type="button" onClick={closeModal} disabled={isSubmitting}>
                انصراف
              </Button>
              <Button size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
