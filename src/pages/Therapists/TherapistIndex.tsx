import { useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import PageBreadcrumb from "../../components/common/PageBreadCrumb.tsx";
import PageMeta from "../../components/common/PageMeta";
import Label from "../../components/form/Label.tsx";
import FileInput from "../../components/form/input/FileInput";
import Input from "../../components/form/input/InputField";
import TextArea from "../../components/form/input/TextArea";
import TableComp, { ActionButtonType, TableColumnType } from "../../components/tables/TableComp.tsx";
import { FilterItemType } from "../../components/tables/TableFilterComp.tsx";
import Button from "../../components/ui/button/Button.tsx";
import { Modal } from "../../components/ui/modal";
import { PlusIcon, TableActionButtonEditIcon } from "../../icons/index.ts";
import { Permission } from "../../classes/Permission.ts";
import { ROUTES } from "../../routes.ts";
import { MediaDisplay, submitAdminResource } from "../../utils/adminForm";

type TherapistItem = {
  id: number;
  first_name?: string;
  last_name?: string;
  profession?: string;
  resume?: string;
  priority?: number | null;
  image?: MediaDisplay | null;
};

function TherapistImage({ item }: { item: TherapistItem }) {
  const url = item.image?.url ?? null;
  if (!url) return <span className="text-gray-400">—</span>;
  return <img src={url} alt="" className="mx-auto h-10 w-10 rounded-full object-cover" />;
}

export default function TherapistIndex() {
  if (Permission.check(["super_admin"]) === false) return <Navigate to={ROUTES.home} replace />;

  const tableReloader = useRef<(() => void) | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editing, setEditing] = useState<TherapistItem | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [profession, setProfession] = useState("");
  const [priority, setPriority] = useState("");
  const [resume, setResume] = useState("");
  const [image, setImage] = useState<MediaDisplay | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  const columns: TableColumnType[] = [
    { name: "id", label: "شناسه", type: "number", notNumberFormat: true },
    { name: "image", label: "تصویر", type: "customComponent", customComponent: TherapistImage, notSortable: true },
    { name: "full_name", label: "نام و نام خانوادگی", type: "text" },
    { name: "priority", label: "اولویت", type: "number" },
    { name: "profession", label: "تخصص", type: "text" },
    { name: "created_at", label: "تاریخ ثبت", type: "datetime" },
  ];

  const openCreate = () => {
    setEditing(null);
    setFirstName("");
    setLastName("");
    setProfession("");
    setPriority("");
    setResume("");
    setImage(null);
    setImageFile(null);
    setFileInputKey((key) => key + 1);
    setIsOpen(true);
  };

  const openEdit = (item: TherapistItem) => {
    setEditing(item);
    setFirstName(item.first_name ?? "");
    setLastName(item.last_name ?? "");
    setProfession(item.profession ?? "");
    setPriority(item.priority == null ? "" : String(item.priority));
    setResume(item.resume ?? "");
    setImage(item.image ?? null);
    setImageFile(null);
    setFileInputKey((key) => key + 1);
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
    { name: "first_name", label: "نام", type: "text", columnSize: 1 },
    { name: "last_name", label: "نام خانوادگی", type: "text", columnSize: 1 },
    { name: "profession", label: "تخصص", type: "text", columnSize: 1 },
  ];

  const imagePreview = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : image?.url ?? null),
    [imageFile, image]
  );

  const closeModal = () => {
    if (isSubmitting) return;
    setIsOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        first_name: firstName,
        last_name: lastName,
        profession,
        priority: priority === "" ? null : Number(priority),
        resume,
      };
      if (imageFile) payload.image = imageFile;
      const response = await submitAdminResource(
        editing ? `api/admin/therapists/${editing.id}` : "api/admin/therapists",
        Boolean(editing),
        payload,
        Boolean(imageFile)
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
      <PageMeta title="درمانگرها" />
      <Button className="mb-3" variant="success" size="sm" startIcon={<PlusIcon />} onClick={openCreate}>
        درمانگر جدید
      </Button>
      <PageBreadcrumb pageTitle="درمانگرها" />
      <div className="space-y-6">
        <TableComp
          apiRequestUrl="api/admin/therapists"
          columns={columns}
          dataPathInApiRequest="data.therapists.data"
          actionButtons={actionButtons}
          filterItems={filterItems}
          wantPagination={true}
          paginationPathInApiRequest="data.therapists"
          tableReloader={(fn) => {
            tableReloader.current = fn;
          }}
        />
      </div>

      <Modal isOpen={isOpen} onClose={closeModal} className="m-4 max-w-[640px]" showCloseButton>
        <div className="w-full rounded-3xl bg-white p-4 lg:p-8 dark:bg-gray-900">
          <div className="px-2">
            <h4 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90">
              {editing ? "ویرایش درمانگر" : "درمانگر جدید"}
            </h4>
            <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">اطلاعات درمانگر را وارد کنید.</p>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 px-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="therapist-first-name">نام</Label>
                <Input
                  id="therapist-first-name"
                  type="text"
                  value={firstName}
                  placeholder="نام"
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="therapist-last-name">نام خانوادگی</Label>
                <Input
                  id="therapist-last-name"
                  type="text"
                  value={lastName}
                  placeholder="نام خانوادگی"
                  onChange={(event) => setLastName(event.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="therapist-profession">تخصص</Label>
                <Input
                  id="therapist-profession"
                  type="text"
                  value={profession}
                  placeholder="مثلاً روانشناس بالینی"
                  onChange={(event) => setProfession(event.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="therapist-priority">اولویت</Label>
                <Input
                  id="therapist-priority"
                  type="number"
                  value={priority}
                  placeholder="اولویت"
                  onChange={(event) => setPriority(event.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>رزومه</Label>
              <TextArea rows={4} value={resume} placeholder="رزومه درمانگر" onChange={setResume} />
            </div>
            <div>
              <Label>تصویر</Label>
              {imagePreview && (
                <img src={imagePreview} alt="" className="mb-3 h-20 w-20 rounded-lg object-cover" />
              )}
              <FileInput
                key={fileInputKey}
                accept="image/jpeg,image/png,image/jpg,image/webp"
                onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
              />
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
