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
import { MediaDisplay } from "../../utils/adminForm";

type BlogRow = {
  id: number;
  main_image?: MediaDisplay | null;
};

function BlogMainImage({ item }: { item: BlogRow }) {
  const url = item.main_image?.url || item.main_image?.conversions?.sm;
  if (!url) return <span className="text-gray-400">—</span>;
  return <img src={url} alt="" className="mx-auto h-10 w-16 rounded object-cover" />;
}

const activeEnum = [
  { key: 1, color: "success" as const, label: "فعال" },
  { key: true, color: "success" as const, label: "فعال" },
  { key: 0, color: "error" as const, label: "غیرفعال" },
  { key: false, color: "error" as const, label: "غیرفعال" },
];

export default function BlogIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const navigate = useNavigate();
  const tableReloader = useRef<(() => void) | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number } | null>(null);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "main_image", label: "تصویر اصلی", type: "customComponent", customComponent: BlogMainImage, notSortable: true },
    { name: "title", label: "عنوان", type: "text", textLimit: 40 },
    { name: "views_count", label: "بازدید", type: "number" },
    { name: "is_active", label: "وضعیت", type: "enum", enumValues: activeEnum },
    { name: "created_at", label: "تاریخ ایجاد", type: "datetime" },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      url: ROUTES.blogEdit,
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
      name: "is_active",
      label: "وضعیت",
      type: "selectBox",
      columnSize: 1,
      options: [
        { label: "فعال", value: 1 },
        { label: "غیرفعال", value: 0 },
      ],
    },
  ];

  return (
    <>
      <PageMeta title="لیست مقالات" />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={() => navigate(ROUTES.blogCreate)}>
        مقاله جدید
      </Button>
      <PageBreadcrumb pageTitle="لیست مقالات" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/blogs"
          columns={columns}
          dataPathInApiRequest="data.blogs.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.blogs"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <ConfirmationDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        text="آیا از حذف این مقاله مطمئن هستید؟"
        onConfirm={() => {
          if (!deleteTarget) return;
          ApiRequest.call(`api/admin/blogs/${deleteTarget.id}`, "DELETE", null, null, true, true).then((response) => {
            if (response.success) tableReloader.current?.();
          });
        }}
      />
    </>
  );
}
