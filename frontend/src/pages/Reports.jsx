import { useState } from "react";
import { FileDown, FileText, Loader2 } from "lucide-react";
import { downloadReport, errorMessage } from "../api/client";
import { useI18n } from "../i18n.jsx";
import { ErrorAlert, PageTitle } from "../components/ui.jsx";

const FORMATS = [
  { id: "pdf", label: "PDF", ext: "application/pdf" },
  { id: "docx", label: "Word", ext: "docx" },
  { id: "xlsx", label: "Excel", ext: "xlsx" },
];

export default function Reports() {
  const { t } = useI18n();
  const [type, setType] = useState("operational");
  const [format, setFormat] = useState("pdf");
  const [days, setDays] = useState(30);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const TYPES = [
    {
      id: "operational",
      title: t("reports.op_title"),
      description: t("reports.op_desc"),
      audience: t("reports.op_audience"),
    },
    {
      id: "management",
      title: t("reports.mg_title"),
      description: t("reports.mg_desc"),
      audience: t("reports.mg_audience"),
    },
  ];

  const generate = async () => {
    const key = `${type}-${format}`;
    setBusy(key);
    setError("");
    try {
      await downloadReport(type, format, days);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy("");
    }
  };

  const sections = type === "operational"
    ? ["reports.op_s1", "reports.op_s2", "reports.op_s3", "reports.op_s4", "reports.op_s5"]
    : ["reports.mg_s1", "reports.mg_s2", "reports.mg_s3", "reports.mg_s4", "reports.mg_s5"];

  return (
    <div>
      <PageTitle
        title={t("reports.title")}
        subtitle={t("reports.subtitle")}
      />
      <ErrorAlert message={error} />

      <div className="grid gap-4 md:grid-cols-2">
        {TYPES.map((item) => (
          <button
            key={item.id}
            onClick={() => setType(item.id)}
            className={`rounded-xl border p-5 text-left transition ${
              type === item.id
                ? "border-sky-500 bg-sky-50 ring-1 ring-sky-500 dark:bg-sky-950/40"
                : "border-line bg-surface hover:border-line"
            }`}
          >
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-sky-600" />
              <h2 className="font-semibold text-fg">{item.title}</h2>
            </div>
            <p className="mt-2 text-sm text-muted">{item.description}</p>
            <p className="mt-2 text-xs text-muted opacity-75">{t("reports.audience", { value: item.audience })}</p>
          </button>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-end gap-4">
          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
              {t("reports.format")}
            </span>
            <div className="flex gap-2">
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFormat(f.id)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    format === f.id
                      ? "bg-slate-900 text-white dark:bg-emerald-600"
                      : "border border-line bg-surface text-muted hover:bg-subtle"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">
              {t("reports.period")}
            </span>
            <input
              type="number"
              min={1}
              max={365}
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-28 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg"
            />
          </label>

          <button
            onClick={generate}
            disabled={Boolean(busy)}
            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            {busy ? t("reports.generating") : t("reports.generate")}
          </button>
        </div>

        <div className="mt-4 rounded-lg bg-subtle p-4 text-xs text-muted">
          <p className="font-semibold text-fg">{t("reports.sections")}</p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {sections.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
