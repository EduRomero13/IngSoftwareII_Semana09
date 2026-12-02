import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search, Zap } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useI18n } from "../i18n.jsx";
import { Badge, EmptyState, ErrorAlert, PageTitle } from "../components/ui.jsx";

const SEVERITIES = ["", "alta", "media", "baja"];
const STATUSES = ["", "pending", "triaged", "escalated", "closed"];

export default function Alerts() {
  const { can } = useAuth();
  const { t, locale } = useI18n();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const page_size = pageSize;

  const load = useCallback(async () => {
    try {
      const params = { page, page_size };
      if (severity) params.severity = severity;
      if (status) params.status = status;
      if (search) params.q = search;
      const { data } = await api.get("/alerts", { params });
      setItems(data.items);
      setTotal(data.total);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [page, severity, status, search, page_size]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const id = setInterval(load, 20000);
    return () => clearInterval(id);
  }, [load]);

  const triage = async (id) => {
    setBusyId(id);
    try {
      await api.post(`/triage/${id}`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <PageTitle
        title={t("alerts.title")}
        subtitle={t("alerts.subtitle", { total })}
        actions={
          <button
            onClick={load}
            className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-muted hover:bg-subtle"
          >
            <RefreshCw className="h-4 w-4" /> {t("common.update")}
          </button>
        }
      />
      <ErrorAlert message={error} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t("alerts.search")}
            className="w-72 rounded-lg border border-line bg-surface py-2 pl-9 pr-3 text-sm text-fg outline-none focus:border-sky-500"
          />
        </div>
        <select
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
        >
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s ? t("alerts.severity_filter", { value: t(`sev.${s}`) }) : t("alerts.all_severities")}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s ? t("alerts.status_filter", { value: t(`status.${s}`) }) : t("alerts.all_statuses")}
            </option>
          ))}
        </select>
      </div>

      {items.length === 0 ? (
        <EmptyState message={t("alerts.empty")} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-subtle text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">{t("alerts.col_id")}</th>
                <th className="px-4 py-3">{t("alerts.col_date")}</th>
                <th className="px-4 py-3">{t("alerts.col_source")}</th>
                <th className="px-4 py-3">{t("alerts.col_severity")}</th>
                <th className="px-4 py-3">{t("alerts.col_title")}</th>
                <th className="px-4 py-3">{t("alerts.col_origin")}</th>
                <th className="px-4 py-3">{t("alerts.col_status")}</th>
                <th className="px-4 py-3 text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((alert) => (
                <tr key={alert.id} className="hover:bg-subtle">
                  <td className="px-4 py-2.5 font-mono text-xs text-muted">#{alert.id}</td>
                  <td className="px-4 py-2.5 text-xs text-muted">
                    {new Date(alert.created_at + "Z").toLocaleString(locale)}
                  </td>
                  <td className="px-4 py-2.5 text-xs uppercase text-muted">{alert.source}</td>
                  <td className="px-4 py-2.5">
                    <Badge kind="severity" value={alert.severity} />
                  </td>
                  <td className="max-w-xs px-4 py-2.5">
                    <Link
                      to={`/alerts/${alert.id}`}
                      className="block truncate font-medium text-fg hover:text-sky-600"
                      title={alert.title}
                    >
                      {alert.title}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-muted">{alert.src_ip}</td>
                  <td className="px-4 py-2.5">
                    <Badge kind="status" value={alert.status} />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {alert.status === "pending" && can("triage.execute") && (
                      <button
                        onClick={() => triage(alert.id)}
                        disabled={busyId === alert.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        {busyId === alert.id ? t("alerts.triaging") : t("alerts.triage")}
                      </button>
                    )}
                    <Link
                      to={`/alerts/${alert.id}`}
                      className="ml-2 inline-flex rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-subtle"
                    >
                      {t("alerts.view_detail")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>
          {t("common.page", { page, pages, total, unit: t("common.records") })}
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 disabled:opacity-40"
          >
            {t("common.previous")}
          </button>
          <button
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 disabled:opacity-40"
          >
            {t("common.next")}
          </button>
        </div>
      </div>
    </div>
  );
}
