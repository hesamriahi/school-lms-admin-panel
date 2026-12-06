import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FreeMode, Navigation } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import useGoBack from "../../hooks/useGoBack";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import PageMeta from "../../components/common/PageMeta";
import Button from "../../components/ui/button/Button";
import { ROUTES } from "../../routes";
import UserHistoryDetailView, { UserHistoryDetail } from "./UserHistoryDetailView";

type HistoryUser = { id?: number; full_name?: string };

export default function UserHistoryUser() {
  const { userId } = useParams<{ userId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const reservationId = searchParams.get("reservation_id");
  const allowed = Permission.check(["super_admin"]);
  const [user, setUser] = useState<HistoryUser | null>(null);
  const [histories, setHistories] = useState<UserHistoryDetail[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;

    const load = async () => {
      if (!userId) {
        setError("شناسه کاربر پیدا نشد.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const response = await ApiRequest.call(`api/admin/user-histories/user/${userId}`, "GET", null, null, false, true);
        if (!active) return;
        const nextUser = (response?.data?.user ?? null) as HistoryUser | null;
        const rows = response?.data?.userHistories;
        const nextHistories = Array.isArray(rows) ? (rows as UserHistoryDetail[]) : [];
        setUser(nextUser);
        setHistories(nextHistories);
        setSelectedKey(nextHistories.length > 0 ? historyKey(nextHistories[0], 0) : null);
        if (!response?.success && nextHistories.length === 0) setError("پرونده‌های این کاربر دریافت نشد.");
      } catch (requestError) {
        console.log(requestError);
        if (active) {
          setUser(null);
          setHistories([]);
          setSelectedKey(null);
          setError("خطا در دریافت پرونده‌ها.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [allowed, userId]);

  if (!allowed) return <Navigate to={ROUTES.home} replace />;

  const openCreate = () => {
    const params = new URLSearchParams();
    const nextUserId = user?.id != null ? String(user.id) : userId;
    if (nextUserId) params.set("user_id", nextUserId);
    if (reservationId) params.set("reservation_id", reservationId);
    navigate({ pathname: ROUTES.userHistoryCreate, search: params.toString() });
  };

  const fullName = user?.full_name?.trim();
  const pageTitle = fullName ? `پرونده‌های ${fullName}` : "پرونده‌های کاربر";
  const selected = histories.find((item, index) => historyKey(item, index) === selectedKey) ?? histories[0] ?? null;

  return (
    <>
      <PageMeta title={pageTitle} />
      <PageBreadcrumb pageTitle={pageTitle} onBack={goBack} />

      {loading ? (
        <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">در حال دریافت اطلاعات...</p>
      ) : error ? (
        <p className="py-6 text-center text-sm text-error-500">{error}</p>
      ) : histories.length === 0 ? (
        <div className="space-y-4">
          <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">فرمی برای این کاربر ثبت نشده است.</p>
          <Button variant="success" size="sm" onClick={openCreate}>
            + ثبت فرم جدید
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <Swiper
            modules={[FreeMode, Navigation]}
            navigation
            freeMode
            slidesPerView="auto"
            spaceBetween={12}
            className="user-history-form-swiper !px-8"
          >
            {histories.map((history, index) => {
              const key = historyKey(history, index);
              const active = key === (selectedKey ?? historyKey(histories[0], 0));
              const title = history.assessment_form?.title?.trim() || "فرم بدون عنوان";
              return (
                <SwiperSlide key={key} className="!w-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedKey(key)}
                    className={`min-w-40 max-w-64 rounded-xl border px-4 py-3 text-right text-sm font-medium transition ${
                      active
                        ? "border-brand-300 bg-brand-50 text-brand-700 ring-1 ring-brand-200 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-200 dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="line-clamp-2">{title}</span>
                  </button>
                </SwiperSlide>
              );
            })}
          </Swiper>

          <Button variant="success" size="sm" onClick={openCreate}>
            + ثبت فرم جدید
          </Button>

          {selected && (
            <UserHistoryDetailView
              history={{
                ...selected,
                user: selected.user ?? (user?.full_name ? { full_name: user.full_name } : selected.user),
              }}
            />
          )}
        </div>
      )}
    </>
  );
}

function historyKey(history: UserHistoryDetail, index: number) {
  return history.id != null ? `id-${history.id}` : `index-${index}`;
}
