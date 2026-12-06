import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import useGoBack from "../../hooks/useGoBack";
import ApiRequest from "../../classes/ApiRequest";
import { Permission } from "../../classes/Permission";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import PageMeta from "../../components/common/PageMeta";
import { ROUTES } from "../../routes";
import UserHistoryDetailView, { UserHistoryDetail } from "./UserHistoryDetailView";

export default function UserHistoryShow() {
  const { id } = useParams<{ id: string }>();
  const goBack = useGoBack();
  const allowed = Permission.check(["super_admin"]);
  const [history, setHistory] = useState<UserHistoryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!allowed) return;
    let active = true;

    const load = async () => {
      if (!id) {
        setError("شناسه پرونده پیدا نشد.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const response = await ApiRequest.call(`api/admin/user-histories/${id}`, "GET", null, null, false, true);
        if (!active) return;
        const next = response?.data?.userHistory as UserHistoryDetail | undefined;
        if (!next) {
          setHistory(null);
          setError("اطلاعات پرونده دریافت نشد.");
          return;
        }
        setHistory(next);
      } catch (requestError) {
        console.log(requestError);
        if (active) setError("خطا در دریافت پرونده.");
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [allowed, id]);

  if (!allowed) return <Navigate to={ROUTES.home} replace />;

  return (
    <>
      <PageMeta title="نمایش پرونده الکترونیک" />
      <PageBreadcrumb pageTitle="نمایش پرونده الکترونیک" onBack={goBack} />

      {loading ? (
        <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">در حال دریافت اطلاعات...</p>
      ) : error || !history ? (
        <p className="py-6 text-center text-sm text-error-500">{error || "پرونده پیدا نشد."}</p>
      ) : (
        <UserHistoryDetailView history={history} />
      )}
    </>
  );
}
