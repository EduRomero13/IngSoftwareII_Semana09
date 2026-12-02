# SOC-Lite · Motor de triaje en Streamlit

App standalone (sin backend, sin PostgreSQL) que expone el **motor heurístico
determinista** de triaje (el mismo que usa SOC-Lite como fallback del agente
LangChain, espejo de `backend/app/services/triage.py::_heuristic`) con
enriquecimiento contextual simulado (VirusTotal / AbuseIPDB / GeoIP mock).

Bilingüe (español/inglés) desde la barra lateral.

## Ejecución local

```bash
pip install -r streamlit/requirements.txt
streamlit run streamlit/app.py
# http://localhost:8501
```

## Despliegue gratuito (Streamlit Community Cloud)

1. El código ya está en GitHub (este repo).
2. Entra a <https://share.streamlit.io> con tu cuenta de GitHub.
3. **Create app** → selecciona el repo →
   - **Main file path:** `streamlit/app.py`
   - **App URL:** elige `soclite-triage.streamlit.app`
4. Deploy. La app queda pública y gratuita.

Opcional: si quieres enriquecimiento real (no simulado), añade las API keys en
**Settings → Secrets** del despliegue (`VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`).

## Verificación de requisitos del artículo

| Requisito | Estado |
| --- | --- |
| Motor en Python desplegado | ✅ Streamlit Community Cloud (gratuito) |
| Motor heurístico | ✅ Espejo determinista del fallback de SOC-Lite |
| Dataset | ✅ Intel local + enriquecimiento simulado; dataset demo en `backend/app/seed` |
