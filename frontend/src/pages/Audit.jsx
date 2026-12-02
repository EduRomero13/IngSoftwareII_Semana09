import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useI18n } from "../i18n.jsx";
import { EmptyState, ErrorAlert, PageTitle, StatCard } from "../components/ui.jsx";

const MODULES = ["", "login", "alerts", "triage", "incidents", "users", "reports", "metrics", "audit"];
const ACTIONS = ["", "IN", "OUT", "CREATE", "UPDATE", "DELETE", "READ", "EXPORT", "EXECUTE"];

const ACTION_COLORS = {
  IN: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40",
  OUT: "text-muted bg-subtle",
  CREATE: "text-sky-700 bg-sky-50 dark:text-sky-300 dark:bg-sky-950/40",
  UPDATE: "text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/40",
  DELETE: "text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-950/40",
  READ: "text-muted bg-subtle",
  EXPORT: "text-purple-700 bg-purple-50 dark:text-purple-300 dark:bg-purple-950/40",
  EXECUTE: "text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/40",
};

export default function Audit() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const isAdmin = user?.role === "admin";
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [module, setModule] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const pageSize = 25;

  const load = useCallback(async () => {
    try {
      const params = { page, page_size: pageSize };
      if (module) params.module = module;
      if (action) params.action = action;
      const { data } = await api.get("/audit", { params });
      setRows(data.items);
      setTotal(data.total);
      const { data: sum } = await api.get("/audit/summary");
      setSummary(sum);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [page, module, action]);

  useEffect(() => {
    load();
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div>
      <PageTitle
        title={t("audit.title")}
        subtitle={t("audit.subtitle")}
        actions={
          <button
            onClick={load}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-muted hover:bg-subtle"
          >
            <RefreshCw className="h-4 w-4" /> {t("common.update")}
          </button>
        }
      />
      <ErrorAlert message={error} />

      {summary && (
        <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label={t("audit.total_events")} value={summary.total} tone="sky" />
          <StatCard
            label={t("audit.active_modules")}
            value={summary.by_module.length}
            hint={t("audit.active_modules_hint")}
          />
          <StatCard
            label={t("audit.top_user")}
            value={summary.top_users[0]?.username || "-"}
            hint={t("audit.top_user_hint", { count: summary.top_users[0]?.count || 0 })}
            tone="emerald"
          />
          <StatCard
            label={t("audit.visibility")}
            value={isAdmin ? t("audit.visibility_global") : t("audit.visibility_own")}
            hint={isAdmin ? t("audit.visibility_hint_admin") : t("audit.visibility_hint_own", { user: user?.username })}
            tone="amber"
          />
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <select
          value={module}
          onChange={(e) => {
            setModule(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
        >
          {MODULES.map((m) => (
            <option key={m} value={m}>
              {m ? t("audit.module_filter", { value: m }) : t("audit.all_modules")}
            </option>
          ))}
        </select>
        <select
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
        >
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {a ? t("audit.action_filter", { value: a }) : t("audit.all_actions")}
            </option>
          ))}
        </select>
        <span className="self-center text-xs text-muted">
          {t("audit.inout_note")}
        </span>
      </div>

      {rows.length === 0 ? (
        <EmptyState message={t("audit.empty")} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-subtle text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">{t("common.date")}</th>
                <th className="px-4 py-3">{t("common.time")}</th>
                <th className="px-4 py-3">{t("common.user")}</th>
                <th className="px-4 py-3">{t("common.module")}</th>
                <th className="px-4 py-3">{t("common.action")}</th>
                <th className="px-4 py-3">{t("audit.col_path")}</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">{t("audit.col_code")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => {
                const created = new Date(row.created_at + "Z");
                return (
                  <tr key={row.id} className="hover:bg-subtle">
                    <td className="px-4 py-2.5 text-xs text-muted">
                      {created.toLocaleDateString(locale)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted">
                      {created.toLocaleTimeString(locale)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-fg">{row.username || "-"}</td>
                    <td className="px-4 py-2.5 text-xs uppercase text-muted">{row.module}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                          ACTION_COLORS[row.action] || "bg-subtle text-muted"
                        }`}
                      >
                        {row.action}
                      </span>
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-2.5 font-mono text-xs text-muted">
                      {row.method} {row.path}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-muted">{row.ip || "-"}</td>
                    <td className="px-4 py-2.5 text-xs text-muted">{row.status_code || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between text-sm text-muted">
        <span>
          {t("common.page", { page, pages, total, unit: t("common.events") })}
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
