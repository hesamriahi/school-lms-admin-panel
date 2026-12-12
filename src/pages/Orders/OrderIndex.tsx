import { useState } from "react";
import { Navigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import SearchableDropDownList from "../../components/common/SearchableDropDownList";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import type { FilterItemCustomComponentProps, FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import { EyeIcon } from "../../icons/index.ts";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";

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
      searchParamName="search"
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

export default function OrderIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "user.full_name", label: "نام کاربر", type: "text", notSortable: true },
    { name: "user.mobile", label: "موبایل", type: "mobile", notSortable: true },
    {
      name: "status",
      label: "وضعیت",
      type: "enum",
      enumValues: [
        { key: "wait_for_payment", color: "warning", label: "در انتظار پرداخت" },
        { key: "pending", color: "info", label: "در انتظار تایید" },
        { key: "paid", color: "success", label: "پرداخت شده" },
        { key: "canceled", color: "error", label: "کنسل شده" },
        { key: "failed", color: "error", label: "ناموفق" },
        { key: "completed", color: "primary", label: "تکمیل شده" },
      ],
    },
    { name: "payable_amount", label: "مبلغ پرداخت شده", type: "number" },
    {
      name: "has_product",
      label: "محصول",
      type: "enum",
      enumValues: [
        { key: true, color: "success", label: "دارد" },
        { key: false, color: "warning", label: "ندارد" },
      ],
    },
    { name: "total_quantity", label: "تعداد", type: "number" },
    { name: "created_at", label: "تاریخ ایجاد", type: "datetime" },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "show",
      label: "نمایش جزئیات",
      icon: <EyeIcon />,
      url: ROUTES.orderShow,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
  ];

  const filterItems: FilterItemType[] = [
    {
      name: "user_id",
      label: "کاربر",
      type: "customComponent",
      columnSize: 2,
      customComponent: UserSearchFilter,
    },
    {
      name: "status",
      label: "وضعیت",
      type: "selectBox",
      columnSize: 1,
      options: [
        { value: "wait_for_payment", label: "در انتظار پرداخت" },
        { value: "pending", label: "در انتظار تایید" },
        { value: "paid", label: "پرداخت شده" },
        { value: "canceled", label: "کنسل شده" },
        { value: "failed", label: "ناموفق" },
        { value: "completed", label: "تکمیل شده" },
      ],
    },
    { name: "search", label: "جستجو", type: "text", columnSize: 2 },
  ];

  return (
    <>
      <PageMeta title="لیست سفارشات" />
      <PageBreadcrumb pageTitle="لیست سفارشات" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/orders"
          columns={columns}
          dataPathInApiRequest="data.orders.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.orders"
        />
      </div>
    </>
  );
}
