import { useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog.tsx";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import { FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { ListIcon, PlusIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import { MediaDisplay } from "../../utils/adminForm";

type GalleryRow = {
  id: number;
  main_image?: MediaDisplay | null;
};

function GalleryMainImage({ item }: { item: GalleryRow }) {
  const url = item.main_image?.url || item.main_image?.conversions?.sm;
  if (!url) return <span className="text-gray-400">—</span>;
  return <img src={url} alt="" className="mx-auto h-10 w-16 rounded object-cover" />;
}

const activeEnum = [
  { key: 1, color: "success" as const, label: "فعال" },
  { key: true, color: "success" as const, label: "فعال" },
  { key: 0, color: "error" as const, label: "غیر فعال" },
  { key: false, color: "error" as const, label: "غیر فعال" },
];

export default function GalleryIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const navigate = useNavigate();
  const tableReloader = useRef<(() => void) | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number } | null>(null);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "main_image", label: "تصویر", type: "customComponent", customComponent: GalleryMainImage, notSortable: true },
    { name: "title", label: "عنوان", type: "text", textLimit: 30 },
    { name: "slug", label: "نامک", type: "text", textLimit: 24 },
    { name: "priority", label: "اولویت", type: "number", notNumberFormat: true },
    { name: "items_count", label: "تعداد تصویر", type: "number", notNumberFormat: true, notSortable: true },
    { name: "is_active", label: "وضعیت", type: "enum", enumValues: activeEnum },
    {
      name: "show_in_home",
      label: "صفحه اصلی",
      type: "enum",
      enumValues: [
        { key: 1, color: "success", label: "نمایش" },
        { key: true, color: "success", label: "نمایش" },
        { key: 0, color: "light", label: "مخفی" },
        { key: false, color: "light", label: "مخفی" },
      ],
    },
    { name: "created_at", label: "تاریخ ثبت", type: "datetime" },
  ];

  const actionButtons: ActionButtonType[] = [
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      url: ROUTES.galleryEdit,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
    {
      name: "items",
      label: "تصاویر",
      icon: <ListIcon />,
      url: ROUTES.galleryItems,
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

  const filterItems: FilterItemType[] = [{ name: "title", label: "عنوان", type: "text", columnSize: 1 }];

  return (
    <>
      <PageMeta title="لیست گالری‌ها" />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={() => navigate(ROUTES.galleryCreate)}>
        گالری جدید
      </Button>
      <PageBreadcrumb pageTitle="لیست گالری‌ها" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/galleries"
          columns={columns}
          dataPathInApiRequest="data.galleries.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.galleries"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <ConfirmationDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        text="آیا از حذف این گالری مطمئن هستید؟"
        onConfirm={() => {
          if (!deleteTarget) return;
          ApiRequest.call(`api/admin/galleries/${deleteTarget.id}`, "DELETE", null, null, true, true).then((response) => {
            if (response.success) tableReloader.current?.();
          });
        }}
      />
    </>
  );
}
