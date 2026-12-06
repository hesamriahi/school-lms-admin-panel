import { useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import Label from "../../components/form/Label.tsx";
import Input from "../../components/form/input/InputField";
import TextArea from "../../components/form/input/TextArea";
import Switch from "../../components/form/switch/Switch";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import { FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import ConfirmationDialog from "../../components/Modals/ConfirmationDialog.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { Modal } from "../../components/ui/modal";
import { ListIcon, PlusIcon, TableActionButtonDeleteIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";

type AssessmentFormItem = {
  id: number;
  title?: string;
  is_active?: boolean | number;
  description?: string;
  priority?: number;
};

function isActiveValue(value: boolean | number | undefined) {
  return value === true || value === 1;
}

export default function AssessmentFormIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const tableReloader = useRef<(() => void) | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editing, setEditing] = useState<AssessmentFormItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AssessmentFormItem | null>(null);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "title", label: "عنوان", type: "text", textLimit: 40 },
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
    { name: "priority", label: "اولویت", type: "number", notNumberFormat: true},
    { name: "created_at", label: "تاریخ ایجاد", type: "datetime" },
  ];

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setPriority("1");
    setIsActive(true);
    setIsOpen(true);
  };

  const openEdit = (item: AssessmentFormItem) => {
    setEditing(item);
    setTitle(item.title ?? "");
    setDescription(item.description ?? "");
    setPriority(String(item.priority ?? 1));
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
    {
      name: "items",
      label: "آیتم‌ها",
      icon: <ListIcon />,
      url: ROUTES.assessmentFormItems,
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

  const closeModal = () => {
    if (isSubmitting) return;
    setIsOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload = {
        title,
        description,
        priority: priority === "" ? 1 : Number(priority),
        is_active: isActive,
      };
      const response = await ApiRequest.call(
        editing ? `api/admin/assessment-forms/${editing.id}` : "api/admin/assessment-forms",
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
      <PageMeta title="لیست فرم های ارزیابی" />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={openCreate}>
        فرم جدید
      </Button>
      <PageBreadcrumb pageTitle="لیست فرم های ارزیابی" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/assessment-forms"
          columns={columns}
          dataPathInApiRequest="data.assessmentForms.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.assessmentForms"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-w-[640px]" showCloseButton>
        <div className="w-full rounded-3xl bg-white p-4 lg:p-8 dark:bg-gray-900">
          <div className="px-2">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {editing ? "ویرایش فرم ارزیابی" : "فرم ارزیابی جدید"}
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">اطلاعات فرم ارزیابی را وارد کنید.</p>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-2">
            <div>
              <Label htmlFor="assessment-form-title">عنوان</Label>
              <Input
                id="assessment-form-title"
                type="text"
                value={title}
                placeholder="عنوان فرم"
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div>
              <Label>توضیحات</Label>
              <TextArea rows={4} value={description} placeholder="توضیحات فرم" onChange={setDescription} />
            </div>
            <div>
              <Label htmlFor="assessment-form-priority">اولویت</Label>
              <Input
                id="assessment-form-priority"
                type="number"
                value={priority}
                placeholder="1"
                onChange={(event) => setPriority(event.target.value)}
              />
            </div>
            <div>
              <Label>وضعیت</Label>
              <div className="mt-2">
                <Switch
                  key={`${editing?.id ?? "new"}-${isActive}`}
                  label="فرم فعال است"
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

      <ConfirmationDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        text="آیا از حذف این فرم ارزیابی مطمئن هستید؟"
        onConfirm={() => {
          if (!deleteTarget) return;
          ApiRequest.call(`api/admin/assessment-forms/${deleteTarget.id}`, "DELETE", null, null, true, true).then(
            (response) => {
              if (response.success) {
                tableReloader.current?.();
              }
            }
          );
        }}
      />
    </>
  );
}
