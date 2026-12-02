import { useCallback, useEffect, useState } from "react";
import { Trash2, UserPlus } from "lucide-react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthContext.jsx";
import { useI18n } from "../i18n.jsx";
import { EmptyState, ErrorAlert, PageTitle } from "../components/ui.jsx";

const EMPTY = { username: "", email: "", full_name: "", password: "", role_name: "analyst" };

export default function Users() {
  const { user: me, can } = useAuth();
  const { t } = useI18n();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/users", { params: { page_size: 50 } });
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
      await api.post("/users", form);
      setForm(EMPTY);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const update = async (id, patch) => {
    try {
      await api.put(`/users/${id}`, patch);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const remove = async (id) => {
    if (!window.confirm(t("users.delete_confirm"))) return;
    try {
      await api.delete(`/users/${id}`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      <PageTitle
        title={t("users.title")}
        subtitle={t("users.subtitle", { total })}
        actions={
          can("users.manage") && (
            <button
              onClick={() => setShowForm((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500"
            >
              <UserPlus className="h-4 w-4" /> {t("users.new")}
            </button>
          )
        }
      />
      <ErrorAlert message={error} />

      {showForm && (
        <form
          onSubmit={create}
          className="mb-5 grid gap-3 rounded-xl border border-line bg-surface p-4 md:grid-cols-5"
        >
          <input
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            placeholder="username"
            required
            minLength={3}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          />
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder={t("users.email_placeholder")}
            required
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          />
          <input
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder={t("users.fullname_placeholder")}
            required
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          />
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder={t("users.password_placeholder")}
            required
            minLength={6}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          />
          <select
            value={form.role_name}
            onChange={(e) => setForm({ ...form, role_name: e.target.value })}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
          >
            <option value="admin">admin</option>
            <option value="analyst">analyst</option>
            <option value="viewer">viewer</option>
          </select>
          <button className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500 md:col-span-5 md:justify-self-start">
            {t("users.create")}
          </button>
        </form>
      )}

      {items.length === 0 ? (
        <EmptyState message={t("users.empty")} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-subtle text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">{t("users.col_id")}</th>
                <th className="px-4 py-3">{t("users.col_username")}</th>
                <th className="px-4 py-3">{t("users.col_name")}</th>
                <th className="px-4 py-3">{t("users.col_email")}</th>
                <th className="px-4 py-3">{t("users.col_role")}</th>
                <th className="px-4 py-3">{t("users.col_active")}</th>
                <th className="px-4 py-3 text-right">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((row) => (
                <tr key={row.id} className="hover:bg-subtle">
                  <td className="px-4 py-2.5 font-mono text-xs text-muted">#{row.id}</td>
                  <td className="px-4 py-2.5 font-medium text-fg">
                    {row.username}
                    {row.username === me?.username && (
                      <span className="ml-2 rounded bg-subtle px-1.5 py-0.5 text-[10px] text-muted">
                        {t("users.you")}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{row.full_name}</td>
                  <td className="px-4 py-2.5 text-xs text-muted">{row.email}</td>
                  <td className="px-4 py-2.5">
                    {can("users.manage") ? (
                      <select
                        value={row.role_name}
                        onChange={(e) => update(row.id, { role_name: e.target.value })}
                        className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-fg"
                      >
                        <option value="admin">admin</option>
                        <option value="analyst">analyst</option>
                        <option value="viewer">viewer</option>
                      </select>
                    ) : (
                      <span className="rounded-full bg-subtle px-2 py-0.5 text-xs font-semibold text-muted">
                        {row.role_name}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={row.is_active}
                      disabled={!can("users.manage") || row.username === me?.username}
                      onChange={(e) => update(row.id, { is_active: e.target.checked })}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {can("users.manage") && row.username !== me?.username && (
                      <button
                        onClick={() => remove(row.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {t("common.delete")}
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
