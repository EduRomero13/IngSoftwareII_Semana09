import { useEffect, useRef, useState } from "react";
import { Bot, Mic, Send, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "../i18n.jsx";
import { useTheme } from "../theme.jsx";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const KEY_STORAGE = "soclite_gemini_key";

const PAGES = {
  dashboard: "/",
  alerts: "/alerts",
  incidents: "/incidents",
  users: "/users",
  audit: "/audit",
  reports: "/reports",
};

const FUNCTION_DECLARATIONS = [
  {
    name: "set_theme",
    description: "Cambia el tema visual de la aplicación. Úsala cuando el usuario pida modo oscuro o modo claro.",
    parameters: {
      type: "OBJECT",
      properties: {
        dark: { type: "BOOLEAN", description: "true para modo oscuro, false para modo claro" },
      },
      required: ["dark"],
    },
  },
  {
    name: "set_language",
    description: "Cambia el idioma de la interfaz entre español e inglés. Úsala cuando el usuario pida cambiar el idioma.",
    parameters: {
      type: "OBJECT",
      properties: {
        language: { type: "STRING", description: "es para español, en para inglés", enum: ["es", "en"] },
      },
      required: ["language"],
    },
  },
  {
    name: "navigate",
    description: "Navega a una página de la aplicación. Páginas: dashboard, alerts, incidents, users, audit, reports.",
    parameters: {
      type: "OBJECT",
      properties: {
        page: { type: "STRING", enum: Object.keys(PAGES), description: "Página de destino" },
      },
      required: ["page"],
    },
  },
];

function getApiKey() {
  return import.meta.env.VITE_GEMINI_API_KEY || localStorage.getItem(KEY_STORAGE) || "";
}

export default function Chatbot() {
  const { t, lang, setLang } = useI18n();
  const { dark, setDark } = useTheme();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [apiKey, setApiKey] = useState(getApiKey);
  const [keyDraft, setKeyDraft] = useState("");
  const recognitionRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, busy, open]);

  const speak = (text) => {
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "en" ? "en-US" : "es-ES";
      speechSynthesis.cancel();
      speechSynthesis.speak(utterance);
    } catch {
      /* TTS opcional */
    }
  };

  const runFunction = (name, args) => {
    switch (name) {
      case "set_theme":
        setDark(Boolean(args.dark));
        return t(args.dark ? "chat.theme_on" : "chat.theme_off");
      case "set_language":
        setLang(args.language === "en" ? "en" : "es");
        // confirma en el idioma destino
        return args.language === "en" ? "Language switched to English." : t("chat.lang_changed");
      case "navigate": {
        const path = PAGES[args.page];
        if (path) navigate(path);
        return t("chat.nav_done", { page: args.page });
      }
      default:
        return "";
    }
  };

  const send = async (text, { voice = false } = {}) => {
    const trimmed = (text || "").trim();
    if (!trimmed || busy || !apiKey) return;

    const history = [...messages, { role: "user", text: trimmed }];
    setMessages(history);
    setInput("");
    setBusy(true);
    let reply = "";
    try {
      reply = await askGemini(history);
    } catch (err) {
      reply = t("chat.error", { message: err.message || "unknown" });
    }
    setBusy(false);
    if (reply) {
      setMessages((prev) => [...prev, { role: "bot", text: reply }]);
      if (voice) speak(reply);
    }
  };

  const askGemini = async (history) => {
    const systemInstruction =
      `Eres el asistente del sistema SOC-Lite (triaje de alertas de seguridad para PYMES). ` +
      `Ejecuta las órdenes del usuario usando las funciones disponibles (cambiar tema, cambiar idioma, navegar). ` +
      `Si la orden es clara, llama a la función sin pedir confirmación. ` +
      `Responde de forma breve (máximo 2 frases) en el idioma del usuario. ` +
      `Contexto actual: tema ${dark ? "oscuro" : "claro"}, idioma ${lang === "es" ? "español" : "inglés"}.`;

    const contents = history.map((msg) => ({
      role: msg.role === "bot" ? "model" : "user",
      parts: [{ text: msg.text }],
    }));

    // Bucle function-calling: ejecuta funciones y reconsulta hasta obtener texto final.
    for (let round = 0; round < 4; round++) {
      const resp = await fetch(`${GEMINI_URL}?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
        }),
      });
      if (!resp.ok) {
        const detail = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${detail.slice(0, 200)}`);
      }
      const data = await resp.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const texts = parts.filter((p) => p.text).map((p) => p.text);
      const calls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);

      if (calls.length === 0) return texts.join(" ").trim();

      contents.push({ role: "model", parts });
      const responses = calls.map((call) => {
        const result = runFunction(call.name, call.args || {});
        return {
          functionResponse: {
            name: call.name,
            response: { result: result || "ok" },
          },
        };
      });
      contents.push({ role: "user", parts: responses });
      if (texts.length) return texts.join(" ").trim();
    }
    return "";
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setMessages((prev) => [...prev, { role: "bot", text: t("chat.voice_unsupported") }]);
      return;
    }
    const recognition = new Recognition();
    recognition.lang = lang === "en" ? "en-US" : "es-ES";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setListening(false);
      send(transcript, { voice: true });
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const saveKey = (event) => {
    event.preventDefault();
    const trimmed = keyDraft.trim();
    if (!trimmed) return;
    localStorage.setItem(KEY_STORAGE, trimmed);
    setApiKey(trimmed);
    setKeyDraft("");
    setMessages([{ role: "bot", text: t("chat.welcome") }]);
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        title={t("chat.title")}
        className="fixed bottom-5 right-5 z-50 flex h-13 w-13 items-center justify-center rounded-full bg-emerald-600 p-3.5 text-white shadow-lg transition hover:bg-emerald-500"
      >
        {open ? <X className="h-6 w-6" /> : <Bot className="h-6 w-6" />}
      </button>

      {open && (
        <div className="fixed bottom-20 right-5 z-50 flex h-[480px] w-[380px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
          <div className="bg-slate-900 px-4 py-3 text-white">
            <p className="text-sm font-semibold">{t("chat.title")}</p>
            <p className="text-[11px] text-slate-400">{t("chat.subtitle")}</p>
          </div>

          {!apiKey ? (
            <form onSubmit={saveKey} className="flex flex-1 flex-col justify-center gap-3 p-5">
              <p className="text-sm text-fg">{t("chat.key_missing")}</p>
              <input
                type="password"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="AIza..."
                className="rounded-lg border border-line bg-app px-3 py-2 text-sm text-fg outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                {t("chat.key_save")}
              </button>
              <p className="text-xs text-muted">{t("chat.key_stored")}</p>
            </form>
          ) : (
            <>
              <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-4">
                <div className="rounded-2xl rounded-tl-sm bg-subtle px-3 py-2 text-sm text-fg">
                  {t("chat.welcome")}
                </div>
                {messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                      msg.role === "user"
                        ? "ml-auto rounded-tr-sm bg-emerald-600 text-white"
                        : "rounded-tl-sm bg-subtle text-fg"
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
                {busy && <div className="text-xs text-muted">{t("chat.thinking")}</div>}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
                className="flex items-center gap-2 border-t border-line p-3"
              >
                <button
                  type="button"
                  onClick={toggleMic}
                  title={t("chat.mic")}
                  className={`rounded-full p-2 transition ${
                    listening
                      ? "animate-pulse bg-red-600 text-white"
                      : "bg-subtle text-muted hover:text-fg"
                  }`}
                >
                  <Mic className="h-4 w-4" />
                </button>
                <input
                  value={listening ? t("chat.listening") : input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t("chat.placeholder")}
                  disabled={listening}
                  className="flex-1 rounded-full border border-line bg-app px-3 py-2 text-sm text-fg outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  title={t("chat.send")}
                  className="rounded-full bg-emerald-600 p-2 text-white transition hover:bg-emerald-500 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
