"""SOC-Lite · Motor de triaje heurístico en Streamlit.

App standalone (sin backend ni PostgreSQL) que replica el motor heurístico
determinista de `backend/app/services/triage.py::_heuristic` y el enriquecimiento
simulado de `backend/app/services/enrichment.py`.

Despliegue gratuito: https://share.streamlit.io (ver streamlit/README.md).
"""

import hashlib
import ipaddress
from datetime import datetime, timezone

import streamlit as st

# --- Intel local (espejo de backend/app/services/enrichment.py) ---
KNOWN_MALICIOUS_IPS = {
    "185.220.101.1": "Tor exit node asociado a actividad abusiva",
    "45.155.205.233": "Escaneo masivo reportado (abuse)",
    "194.26.229.11": "Fuerza bruta SSH reportada",
    "91.240.118.172": "C2 de malware reportado",
    "103.149.162.74": "Brute force RDP reportado",
    "193.32.162.229": "Botnet Mirai conocida",
    "23.129.64.212": "Escaneo de puertos reportado",
}

KNOWN_BENIGN_IPS = {
    "8.8.8.8": "Google Public DNS",
    "1.1.1.1": "Cloudflare DNS",
    "9.9.9.9": "Quad9 DNS",
    "151.101.1.69": "Fastly CDN",
}

GEO_DB = {
    "185.220.101.1": ("Germany", "Frankfurt"),
    "45.155.205.233": ("Russia", "Moscow"),
    "194.26.229.11": ("Netherlands", "Amsterdam"),
    "91.240.118.172": ("Ukraine", "Kyiv"),
    "103.149.162.74": ("Vietnam", "Hanoi"),
    "193.32.162.229": ("China", "Beijing"),
    "23.129.64.212": ("United States", "New York"),
    "8.8.8.8": ("United States", "Mountain View"),
    "1.1.1.1": ("Australia", "Sydney"),
    "9.9.9.9": ("United States", "Berkeley"),
    "151.101.1.69": ("United States", "San Francisco"),
}

TEXT = {
    "es": {
        "title": "SOC-Lite · Motor de triaje",
        "subtitle": "Motor heurístico determinista (fallback del agente LLM) · NIST CSF DE.AE",
        "lang_label": "Idioma / Language",
        "form_header": "Datos de la alerta",
        "f_title": "Título",
        "f_source": "Fuente (Wazuh / OPNsense)",
        "f_severity": "Severidad original",
        "f_src": "IP de origen",
        "f_dst": "IP de destino",
        "f_desc": "Descripción",
        "run": "Ejecutar triaje",
        "verdict": "Veredicto",
        "final_severity": "Severidad final",
        "confidence": "Confianza",
        "engine": "Motor",
        "enrichment": "Enriquecimiento contextual",
        "summary": "Resumen ejecutivo",
        "actions": "Acciones recomendadas",
        "examples": "Ejemplos rápidos",
        "ex_malicious": "IP maliciosa conocida",
        "ex_internal": "Escaneo interno (falso positivo)",
        "ex_unknown": "IP desconocida (sospechoso)",
        "score_breakdown": "Factores del puntaje",
        "footnote": "Las alertas nunca salen hacia APIs externas de LLM: enriquecimiento simulado determinista (o real con API keys en secrets).",
    },
    "en": {
        "title": "SOC-Lite · Triage engine",
        "subtitle": "Deterministic heuristic engine (LLM agent fallback) · NIST CSF DE.AE",
        "lang_label": "Idioma / Language",
        "form_header": "Alert details",
        "f_title": "Title",
        "f_source": "Source (Wazuh / OPNsense)",
        "f_severity": "Original severity",
        "f_src": "Source IP",
        "f_dst": "Destination IP",
        "f_desc": "Description",
        "run": "Run triage",
        "verdict": "Verdict",
        "final_severity": "Final severity",
        "confidence": "Confidence",
        "engine": "Engine",
        "enrichment": "Contextual enrichment",
        "summary": "Executive summary",
        "actions": "Recommended actions",
        "examples": "Quick examples",
        "ex_malicious": "Known malicious IP",
        "ex_internal": "Internal scan (false positive)",
        "ex_unknown": "Unknown IP (suspicious)",
        "score_breakdown": "Score factors",
        "footnote": "Alerts never leave towards external LLM APIs: deterministic simulated enrichment (or real with API keys in secrets).",
    },
}

VERDICT_LABEL = {
    "es": {"verdadero_positivo": "🚨 Verdadero positivo", "falso_positivo": "✅ Falso positivo", "sospechoso": "⚠️ Sospechoso"},
    "en": {"verdadero_positivo": "🚨 True positive", "falso_positivo": "✅ False positive", "sospechoso": "⚠️ Suspicious"},
}


def _stable_score(key: str, salt: str) -> int:
    digest = hashlib.sha256(f"{salt}:{key}".encode()).hexdigest()
    return int(digest[:6], 16) % 101


def _is_private(ip: str) -> bool:
    try:
        return ipaddress.ip_address(ip).is_private
    except ValueError:
        return False


def mock_virustotal(ioc: str) -> dict:
    if ioc in KNOWN_MALICIOUS_IPS:
        score, detections = 78, 14
    elif ioc in KNOWN_BENIGN_IPS:
        score, detections = 2, 0
    else:
        score, detections = _stable_score(ioc, "vt") // 3, 0
    return {
        "ioc": ioc,
        "malicious_detections": detections,
        "suspicious_detections": 1 if 20 <= score < 50 else 0,
        "reputation_score": score,
        "report_url": f"https://www.virustotal.com/gui/ip-address/{ioc}",
        "mock": True,
    }


def mock_abuseipdb(ip: str) -> dict:
    if ip in KNOWN_MALICIOUS_IPS:
        confidence, abuse_score = 100, 92
    elif ip in KNOWN_BENIGN_IPS or _is_private(ip):
        confidence, abuse_score = 85, 0
    else:
        abuse_score = _stable_score(ip, "abuse") // 4
        confidence = 60 + (_stable_score(ip, "conf") % 30)
    return {
        "ip": ip,
        "abuse_confidence_score": abuse_score,
        "total_reports": abuse_score * 3 if abuse_score else 0,
        "mock": True,
    }


def mock_geoip(ip: str) -> dict:
    if _is_private(ip):
        return {"ip": ip, "country": "Private", "city": "LAN", "is_private": True, "mock": True}
    country, city = GEO_DB.get(ip, ("Unknown", "Unknown"))
    return {"ip": ip, "country": country, "city": city, "is_private": False, "mock": True}


def enrich_ip(ip: str) -> dict:
    return {
        "virustotal": mock_virustotal(ip),
        "abuseipdb": mock_abuseipdb(ip),
        "geoip": mock_geoip(ip),
    }


def heuristic(title: str, source: str, severity: str, src_ip: str, dst_ip: str) -> dict:
    """Espejo determinista de backend/app/services/triage.py::_heuristic."""
    enrichment = enrich_ip(src_ip or dst_ip or "")
    vt = enrichment.get("virustotal", {})
    abuse = enrichment.get("abuseipdb", {})
    factors: list[dict] = []
    score = 0

    if src_ip in KNOWN_MALICIOUS_IPS:
        score += 45
        factors.append({"factor": f"IP {src_ip}: {KNOWN_MALICIOUS_IPS[src_ip]}", "points": +45})
    if (vt.get("malicious_detections") or 0) > 0:
        score += 35
        factors.append({"factor": f"VirusTotal: {vt['malicious_detections']} detecciones maliciosas", "points": +35})
    if (abuse.get("abuse_confidence_score") or 0) >= 75:
        score += 30
        factors.append({"factor": f"AbuseIPDB: {abuse['abuse_confidence_score']}% confianza de abuso", "points": +30})
    if severity == "alta":
        score += 25
        factors.append({"factor": "Severidad original alta", "points": +25})
    elif severity == "media":
        score += 10
        factors.append({"factor": "Severidad original media", "points": +10})
    if _is_private(src_ip) and score < 45:
        score -= 15
        factors.append({"factor": "Origen en red privada (posible tráfico interno)", "points": -15})

    if score >= 60:
        verdict, final_severity = "verdadero_positivo", "alta"
        confidence = min(0.95, 0.6 + score / 300)
    elif score >= 30:
        verdict, final_severity = "sospechoso", "media"
        confidence = 0.55
    else:
        verdict, final_severity = "falso_positivo", "baja"
        confidence = 0.65

    reasons = " ".join(f["factor"] for f in factors) or "Sin indicios de amenaza en el enriquecimiento consultado."
    summary = (
        f"Alerta '{title}' ({source}, severidad {severity}). {reasons} "
        f"Veredicto: {verdict.replace('_', ' ')} con severidad final {final_severity}."
    )
    if verdict == "verdadero_positivo":
        actions = [
            f"Bloquear {src_ip} en el firewall/IDS de perímetro",
            "Crear incidente y escalar al responsable de seguridad",
            "Revisar el host de destino en busca de indicadores de compromiso",
            "Correlacionar con alertas de las últimas 24 h del mismo origen",
        ]
    elif verdict == "sospechoso":
        actions = [
            "Solicitar contexto adicional (logs del host, tráfico asociado)",
            "Monitorear el origen durante las próximas 24 h",
            "Verificar si la actividad está asociada a un cambio o job conocido",
        ]
    else:
        actions = [
            "Marcar como falso positivo y documentar el motivo",
            "Evaluar afinar la regla para reducir ruido recurrente",
        ]

    return {
        "verdict": verdict,
        "severity": final_severity,
        "confidence": round(confidence, 2),
        "summary": summary,
        "actions": actions,
        "factors": factors,
        "enrichment": enrichment,
        "engine": "heuristic",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# --- UI ---
st.set_page_config(page_title="SOC-Lite · Triaje", page_icon="🛡️", layout="wide")

lang = st.sidebar.radio(TEXT["es"]["lang_label"], ["es", "en"], horizontal=True)
T = TEXT[lang]

st.title("🛡️ " + T["title"])
st.caption(T["subtitle"])

with st.form("alert_form"):
    st.subheader(T["form_header"])
    col1, col2 = st.columns(2)
    title = col1.text_input(T["f_title"], value="Posible fuerza bruta SSH detectada")
    source = col2.text_input(T["f_source"], value="wazuh")
    severity = st.select_slider(T["f_severity"], options=["baja", "media", "alta"], value="alta")
    col3, col4 = st.columns(2)
    src_ip = col3.text_input(T["f_src"], value="194.26.229.11")
    dst_ip = col4.text_input(T["f_dst"], value="192.168.1.50")
    description = st.text_area(T["f_desc"], value="Múltiples intentos fallidos de autenticación SSH en el puerto 22.")
    run = st.form_submit_button("🚀 " + T["run"], use_container_width=True)

st.sidebar.subheader("⚙️ " + T["examples"])
if st.sidebar.button(T["ex_malicious"], use_container_width=True):
    st.session_state.update(title="Posible fuerza bruta SSH", src_ip="194.26.229.11", severity="alta")
    st.rerun()
if st.sidebar.button(T["ex_internal"], use_container_width=True):
    st.session_state.update(title="Escaneo de puertos interno", src_ip="192.168.1.15", severity="media")
    st.rerun()
if st.sidebar.button(T["ex_unknown"], use_container_width=True):
    st.session_state.update(title="Tráfico hacia IP desconocida", src_ip="203.0.113.77", severity="media")
    st.rerun()

if run:
    result = heuristic(title, source, severity, src_ip.strip(), dst_ip.strip())
    st.divider()

    colv, cols, colc, cole = st.columns(4)
    colv.metric(T["verdict"], VERDICT_LABEL[lang][result["verdict"]])
    cols.metric(T["final_severity"], result["severity"].upper())
    colc.metric(T["confidence"], f"{result['confidence'] * 100:.0f}%")
    cole.metric(T["engine"], result["engine"])

    left, right = st.columns(2)
    with left:
        st.subheader("📝 " + T["summary"])
        st.info(result["summary"])
        st.subheader("✅ " + T["actions"])
        for action in result["actions"]:
            st.markdown(f"- {action}")
        st.subheader("🧮 " + T["score_breakdown"])
        st.dataframe(
            [{"factor": f["factor"], "points": f["points"]} for f in result["factors"]] or [{"factor": "—", "points": 0}],
            use_container_width=True,
            hide_index=True,
        )
    with right:
        st.subheader("🌐 " + T["enrichment"])
        st.json(result["enrichment"])

    st.caption(T["footnote"])
