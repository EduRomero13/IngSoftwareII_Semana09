import { useCallback, useEffect, useState } from "react";
import { Plus, XCircle } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useI18n } from "../i18n.jsx";
import { Badge, EmptyState, ErrorAlert, PageTitle } from "../components/ui.jsx";

export default function Incidents() {
  const { can } = useAuth();
  const { t, locale } = useI18n();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", severity: "media", ticket_id: "", notes: "" });

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/incidents", { params: { page_size: 50 } });
      setItems(data.items);
      setTotal(data.total);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (event) => {
    event.preventDefault();
    try {
      await api.post("/incidents", {
        title: form.title,
        severity: form.severity,
        ticket_id: form.ticket_id || null,
        notes: form.notes || null,
      });
      setForm({ title: "", severity: "media", ticket_id: "", notes: "" });
      setShowForm(false);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const close = async (id) => {
    try {
      await api.patch(`/incidents/${id}`, { status: "closed" });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      <PageTitle
        title={t("incidents.title")}
        subtitle={t("incidents.subtitle", { total })}
        actions={
          can("incidents.write") && (
            <button
              onClick={() => setShowForm((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"
            >
              <Plus className="h-4 w-4" /> {t("incidents.new")}
            </button>
          )
        }
      />
      <ErrorAlert message={error} />

      {showForm && (
        <form
          onSubmit={create}
          className="mb-5 grid gap-3 rounded-xl border border-line bg-surface p-4 md:grid-cols-4"
        >
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={t("incidents.title_placeholder")}
            required
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg md:col-span-2"
          />
          <select
            value={form.severity}
            onChange={(e) => setForm({ ...form, severity: e.target.value })}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          >
            <option value="alta">{t("incidents.sev_high")}</option>
            <option value="media">{t("incidents.sev_medium")}</option>
            <option value="baja">{t("incidents.sev_low")}</option>
          </select>
          <input
            value={form.ticket_id}
            onChange={(e) => setForm({ ...form, ticket_id: e.target.value })}
            placeholder={t("incidents.ticket_placeholder")}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          />
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder={t("incidents.notes_placeholder")}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg md:col-span-3"
            rows={2}
          />
          <button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500">
            {t("common.create")}
          </button>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState message={t("incidents.empty")} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-subtle text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">{t("incidents.col_title")}</th>
                <th className="px-4 py-3">{t("incidents.col_severity")}</th>
                <th className="px-4 py-3">{t("incidents.col_status")}</th>
                <th className="px-4 py-3">{t("incidents.col_opened")}</th>
                <th className="px-4 py-3">{t("incidents.col_ticket")}</th>
                <th className="px-4 py-3 text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((incident) => (
                <tr key={incident.id} className="hover:bg-subtle">
                  <td className="px-4 py-2.5 font-mono text-xs text-muted">#{incident.id}</td>
                  <td className="px-4 py-2.5 font-medium text-fg">{incident.title}</td>
                  <td className="px-4 py-2.5">
                    <Badge kind="severity" value={incident.severity} />
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge kind="status" value={incident.status} />
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted">
                    {new Date(incident.opened_at + "Z").toLocaleString(locale)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-muted">
                    {incident.ticket_id || "-"}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {incident.status !== "closed" && can("incidents.write") && (
                      <button
                        onClick={() => close(incident.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-subtle"
                      >
                        <XCircle className="h-3.5 w-3.5" /> {t("common.close")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
