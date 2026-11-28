import { useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import Label from "../../components/form/Label.tsx";
import Input from "../../components/form/input/InputField";
import Switch from "../../components/form/switch/Switch";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import { FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { Modal } from "../../components/ui/modal";
import { PlusIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";

type RoomItem = {
  id: number;
  name?: string;
  is_active?: boolean | number;
};

function isActiveValue(value: boolean | number | undefined) {
  return value === true || value === 1;
}

export default function RoomIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const tableReloader = useRef<(() => void) | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editing, setEditing] = useState<RoomItem | null>(null);
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "name", label: "نام", type: "text", textLimit: 40 },
    {
      name: "is_active",
      label: "وضعیت",
      type: "enum",
      enumValues: [
        { key: 1, color: "success", label: "فعال" },
        { key: true, color: "success", label: "فعال" },
        { key: 0, color: "error", label: "غیر فعال" },
        { key: false, color: "error", label: "غیر فعال" },
      ],
    },
    { name: "created_at", label: "تاریخ ثبت", type: "datetime" },
  ];

  const openCreate = () => {
    setEditing(null);
    setName("");
    setIsActive(true);
    setIsOpen(true);
  };

  const openEdit = (item: RoomItem) => {
    setEditing(item);
    setName(item.name ?? "");
    setIsActive(isActiveValue(item.is_active));
    setIsOpen(true);
  };

  const actionButtons: ActionButtonType[] = [
    {
      name: "edit",
      label: "ویرایش",
      icon: <TableActionButtonEditIcon />,
      onClick: openEdit,
      className: "hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90",
    },
  ];

  const filterItems: FilterItemType[] = [
    { name: "search", label: "نام", type: "text", columnSize: 1 },
    {
      name: "is_active",
      label: "وضعیت",
      type: "selectBox",
      columnSize: 1,
      options: [
        { label: "فعال", value: "1" },
        { label: "غیر فعال", value: "0" },
      ],
    },
  ];

  const closeModal = () => {
    if (isSubmitting) return;
    setIsOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload = { name, is_active: isActive ? 1 : 0 };
      const response = await ApiRequest.call(
        editing ? `api/admin/rooms/${editing.id}` : "api/admin/rooms",
        editing ? "PUT" : "POST",
        payload,
        null,
        true,
        true
      );
      if (response.success) {
        setIsOpen(false);
        tableReloader.current?.();
      }
    } catch (error) {
      console.log(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="اتاق ها" />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={openCreate}>
        اتاق جدید
      </Button>
      <PageBreadcrumb pageTitle="اتاق ها" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/rooms"
          columns={columns}
          dataPathInApiRequest="data.rooms.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.rooms"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-w-[520px]" showCloseButton>
        <div className="w-full rounded-3xl bg-white p-4 lg:p-8 dark:bg-gray-900">
          <div className="px-2">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {editing ? "ویرایش اتاق" : "اتاق جدید"}
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">نام و وضعیت اتاق را وارد کنید.</p>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-2">
            <div>
              <Label htmlFor="room-name">نام</Label>
              <Input
                id="room-name"
                type="text"
                value={name}
                placeholder="نام اتاق"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div>
              <Label>وضعیت</Label>
              <div className="mt-2">
                <Switch
                  key={`${editing?.id ?? "new"}-${isActive}`}
                  label="اتاق فعال است"
                  defaultChecked={isActive}
                  onChange={setIsActive}
                />
              </div>
            </div>
            <div className="mt-2 flex items-center justify-end gap-3">
              <Button variant="outline" size="sm" type="button" onClick={closeModal} disabled={isSubmitting}>
                انصراف
              </Button>
              <Button size="sm" type="submit" disabled={isSubmitting}>
                {isSubmitting ? "در حال ذخیره..." : "ذخیره"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </>
  );
}
