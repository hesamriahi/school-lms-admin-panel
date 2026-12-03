import { useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import dayjs from "dayjs";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import SearchableDropDownList from "../../components/common/SearchableDropDownList";
import PersianDateTimePicker from "../../components/form/DatePicker/PersianDateTimePicker";
import Label from "../../components/form/Label";
import Select from "../../components/form/Select";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import type { FilterItemCustomComponentProps, FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import PageMeta from "../../components/common/PageMeta";
import Button from "../../components/ui/button/Button.tsx";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { PlusIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import { ROUTES } from "../../routes.ts";
import CreateEditReservation from "./CreateEditReservation";

type RoomOption = { id: number; name?: string };

function UserSearchFilter({ filter, setFilter, filterItem }: FilterItemCustomComponentProps) {
  const value = filter[filterItem.name];
  const [selected, setSelected] = useState<{ value: string | number; label: string } | null>(null);
  const hasValue = value != null && value !== "";
  const defaultValue = !hasValue
    ? null
    : selected && selected.value == value
      ? selected
      : { value, label: String(value) };

  return (
    <SearchableDropDownList
      key={hasValue ? "user-set" : "user-none"}
      label={filterItem.label}
      apiUrl="api/admin/user-search"
      searchParamName="q"
      dataPath="data.users"
      valueKey="id"
      labelKey="full_name"
      placeholder="جستجوی کاربر"
      defaultValue={defaultValue}
      onChange={(option) => {
        setSelected(option);
        setFilter(filterItem.name, option ? option.value : null);
      }}
    />
  );
}

function TherapistSearchFilter({ filter, setFilter, filterItem }: FilterItemCustomComponentProps) {
  const value = filter[filterItem.name];
  const [selected, setSelected] = useState<{ value: string | number; label: string } | null>(null);
  const hasValue = value != null && value !== "";
  const defaultValue = !hasValue
    ? null
    : selected && selected.value == value
      ? selected
      : { value, label: String(value) };

  return (
    <SearchableDropDownList
      key={hasValue ? "therapist-set" : "therapist-none"}
      label={filterItem.label}
      apiUrl="api/admin/therapist-search"
      searchParamName="q"
      dataPath="data.therapists"
      valueKey="id"
      placeholder="جستجوی درمانگر"
      getLabel={(item) =>
        item.full_name?.trim() || `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim()
      }
      defaultValue={defaultValue}
      onChange={(option) => {
        setSelected(option);
        setFilter(filterItem.name, option ? option.value : null);
      }}
    />
  );
}

function RoomFilter({ setFilter, filterItem }: FilterItemCustomComponentProps) {
  const rooms = useSelector(
    (state: { homeSlice: { rooms?: RoomOption[] } }) => state.homeSlice.rooms ?? []
  );

  return (
    <>
      <Label>{`اتاق`}</Label>
      <Select
        options={rooms.map((room) => ({
          value: String(room.id),
          label: room.name || `اتاق ${room.id}`,
        }))}
        placeholder={filterItem.label}
        onChange={(value) => setFilter(filterItem.name, value)}
      />
    </>
  );
}

function DateFilter({ filter, setFilter, filterItem }: FilterItemCustomComponentProps) {
  const value = filter[filterItem.name];
  const dateValue = value != null && value !== "" ? String(value) : undefined;

  return (
    <div>
      <Label htmlFor="reservation-filter-date">{filterItem.label}</Label>
      <PersianDateTimePicker
        key={dateValue ?? "date-none"}
        id="reservation-filter-date"
        mode="date"
        placeholder="انتخاب تاریخ"
        defaultValue={dateValue}
        onChange={(next) => setFilter(filterItem.name, next)}
      />
    </div>
  );
}

export default function ReservationIndex() {
  const tableReloader = useRef<(() => void) | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "user.full_name", label: "کاربر", type: "text", textLimit: 30, notSortable: true },
    { name: "therapist.full_name", label: "درمانگر", type: "text", textLimit: 30, notSortable: true },
    {
      name: "status",
      label: "وضعیت",
      type: "enum",
      enumValues: [
        { key: "created", color: "info", label: "ایجاد شده" },
        { key: "reserved", color: "warning", label: "رزرو شده" },
        { key: "done", color: "success", label: "انجام شده" },
        { key: "cancelled", color: "error", label: "لغو شده" },
      ],
    },
    { name: "room.name", label: "اتاق", type: "text", notSortable: true },
    { name: "price", label: "مبلغ", type: "number" },
    { name: "date", label: "تاریخ", type: "date" },
    { name: "start_time", label: "ساعت شروع", type: "number", notNumberFormat: true },
    { name: "end_time", label: "ساعت پایان", type: "number", notNumberFormat: true },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
      onClick: (item) => {
        setEditingId(item.id);
        setModalOpen(true);
      },
    },
    {
      name: "delete",
      label: "حذف",
      icon: <TableActionButtonDeleteIcon />,
      className: "hover:text-error-500 dark:text-gray-400 dark:hover:text-error-500",
      onClick: (item) => setPendingDeleteId(item.id),
    },
  ];

  const filterItems: FilterItemType[] = [
    {
      name: "room_id",
      label: "اتاق",
      type: "customComponent",
      columnSize: 1,
      customComponent: RoomFilter,
    },
    {
      name: "user_id",
      label: "کاربر",
      type: "customComponent",
      columnSize: 2,
      customComponent: UserSearchFilter,
    },
    {
      name: "therapist_id",
      label: "درمانگر",
      type: "customComponent",
      columnSize: 2,
      customComponent: TherapistSearchFilter,
    },
    {
      name: "date",
      label: "تاریخ",
      type: "customComponent",
      columnSize: 1,
      customComponent: DateFilter,
    },
    {
      name: "status",
      label: "وضعیت",
      type: "selectBox",
      columnSize: 1,
      options: [
        { value: "created", label: "ایجاد شده" },
        { value: "reserved", label: "رزرو شده" },
        { value: "done", label: "انجام شده" },
        { value: "cancelled", label: "لغو شده" },
      ],
    },
  ];

  const deleteReservation = () => {
    if (pendingDeleteId == null) return;
    ApiRequest.call(`api/admin/reservations/${pendingDeleteId}`, "DELETE", null, null, true, true).then(
      (response) => {
        if (response.success) tableReloader.current?.();
      }
    );
  };

  return (
    <>
      <PageMeta title="لیست نوبت ها" />
      <Button
        className="mb-3"
        variant="success"
        size="sm"
        startIcon={<PlusIcon />}
        onClick={() => {
          setEditingId(null);
          setModalOpen(true);
        }}
      >
        نوبت جدید
      </Button>
      <PageBreadcrumb pageTitle="لیست نوبت ها" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/reservations"
          columns={columns}
          dataPathInApiRequest="data.reservations.data"
          paginationPathInApiRequest="data.reservations"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <CreateEditReservation
        isOpen={modalOpen}
        reservationId={editingId}
        defaultDate={dayjs().format("YYYY-MM-DD")}
        onClose={() => setModalOpen(false)}
        onSaved={() => tableReloader.current?.()}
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
