import { useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import SearchableDropDownList from "../../components/common/SearchableDropDownList";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog.tsx";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import type { FilterItemCustomComponentProps, FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import PageMeta from "../../components/common/PageMeta";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { EyeIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import { ROUTES } from "../../routes.ts";

function SearchFilter({ filter, setFilter, filterItem }: FilterItemCustomComponentProps) {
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
      key={hasValue ? `${filterItem.name}-set` : `${filterItem.name}-none`}
      label={filterItem.label}
      apiUrl={filterItem.name === "user_id" ? "api/admin/user-search" : filterItem.name === "assessment_form_id" ? "api/admin/assessment-forms/search" : "api/admin/reservations"}
      searchParamName={filterItem.name === "user_id" ? "q" : "search"}
      dataPath={
        filterItem.name === "user_id"
          ? "data.users"
          : filterItem.name === "assessment_form_id"
            ? "data.assessmentForms"
            : "data.reservations.data"
      }
      valueKey="id"
      labelKey={filterItem.name === "assessment_form_id" ? "title" : "full_name"}
      placeholder={filterItem.label}
      minSearchLength={1}
      getLabel={
        filterItem.name === "reservation_id"
          ? (item) => {
              const userName = item.user?.full_name?.trim() || "بدون کاربر";
              const date = item.date ? String(item.date) : "";
              return `#${item.id} ${userName}${date ? ` - ${date}` : ""}`;
            }
          : undefined
      }
      defaultValue={defaultValue}
      onChange={(option) => {
        setSelected(option);
        setFilter(filterItem.name, option ? option.value : null);
      }}
    />
  );
}

export default function UserHistoryIndex() {
  const tableReloader = useRef<(() => void) | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "user.full_name", label: "کاربر", type: "text", textLimit: 30, notSortable: true },
    { name: "creator.name", label: "ثبت‌کننده", type: "text", textLimit: 30, notSortable: true },
    { name: "assessment_form.title", label: "فرم ارزیابی", type: "text", textLimit: 40, notSortable: true },
    {
      name: "status",
      label: "وضعیت",
      type: "enum",
      enumValues: [
        { key: "draft", color: "warning", label: "پیش‌نویس" },
        { key: "completed", color: "success", label: "تکمیل شده" },
        { key: "deleted", color: "error", label: "حذف شده" },
      ],
    },
    { name: "created_at", label: "تاریخ ایجاد", type: "datetime" },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "show",
      label: "نمایش",
      icon: <EyeIcon />,
      url: ROUTES.userHistoryShow,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      url: ROUTES.userHistoryEdit,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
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
      name: "reservation_id",
      label: "نوبت",
      type: "customComponent",
      columnSize: 2,
      customComponent: SearchFilter,
    },
    {
      name: "user_id",
      label: "کاربر",
      type: "customComponent",
      columnSize: 2,
      customComponent: SearchFilter,
    },
    {
      name: "assessment_form_id",
      label: "فرم ارزیابی",
      type: "customComponent",
      columnSize: 2,
      customComponent: SearchFilter,
    },
    {
      name: "status",
      label: "وضعیت",
      type: "selectBox",
      columnSize: 1,
      options: [
        { value: "draft", label: "پیش‌نویس" },
        { value: "completed", label: "تکمیل شده" },
        { value: "deleted", label: "حذف شده" },
      ],
    },
    {
      name: "date",
      label: "بازه زمانی",
      type: "datetimeRange",
      columnSize: 2,
    },
  ];

  return (
    <>
      <PageMeta title="فرم های تکمیل شده" />
      <PageBreadcrumb pageTitle="فرم های تکمیل شده" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/user-histories"
          columns={columns}
          dataPathInApiRequest="data.userHistories.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.userHistories"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>
      <ConfirmationDialog
        isOpen={pendingDeleteId !== null}
        onClose={() => setPendingDeleteId(null)}
        text="آیا از حذف این پرونده مطمئن هستید؟"
        onConfirm={() => {
          if (pendingDeleteId == null) return;
          ApiRequest.call(`api/admin/user-histories/${pendingDeleteId}`, "DELETE", null, null, true, true).then(
            (response) => {
              if (response.success) tableReloader.current?.();
            }
          );
        }}
      />
    </>
  );
}
