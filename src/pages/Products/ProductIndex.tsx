import { useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog.tsx";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import { FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { PlusIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";

export default function ProductIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const navigate = useNavigate();
  const tableReloader = useRef<(() => void) | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number } | null>(null);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "title", label: "عنوان", type: "text", textLimit: 40 },
    { name: "price", label: "قیمت", type: "number" },
    { name: "quantity", label: "موجودی", type: "number" },
    { name: "priority", label: "اولویت", type: "number", notNumberFormat: true },
    { name: "created_at", label: "تاریخ ایجاد", type: "datetime" },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      url: ROUTES.productEdit,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
    {
      name: "delete",
      label: "حذف",
      icon: <TableActionButtonDeleteIcon />,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
      onClick: (item) => setDeleteTarget(item),
    },
  ];

  const filterItems: FilterItemType[] = [
    { name: "title", label: "عنوان", type: "text", columnSize: 1 },
    {
      name: "status",
      label: "وضعیت",
      type: "selectBox",
      columnSize: 1,
      options: [
        { label: "موجود", value: "available" },
        { label: "ناموجود", value: "out_of_stock" },
        { label: "غیرقابل فروش", value: "unavailable" },
        { label: "پیش‌نویس", value: "draft" },
      ],
    },
  ];

  return (
    <>
      <PageMeta title="لیست محصولات" />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={() => navigate(ROUTES.productCreate)}>
        محصول جدید
      </Button>
      <PageBreadcrumb pageTitle="لیست محصولات" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/products"
          columns={columns}
          dataPathInApiRequest="data.products.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.products"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <ConfirmationDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        text="آیا از حذف این محصول مطمئن هستید؟"
        onConfirm={() => {
          if (!deleteTarget) return;
          ApiRequest.call(`api/admin/products/${deleteTarget.id}`, "DELETE", null, null, true, true).then((response) => {
            if (response.success) tableReloader.current?.();
          });
        }}
      />
    </>
  );
}
