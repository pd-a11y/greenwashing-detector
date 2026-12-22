# Both services in one container, for any host that runs a Docker image.
# render.yaml describes the free one that DEPLOYMENT.md uses.
FROM python:3.11-slim

# WeasyPrint draws the PDF with these
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libpango-1.0-0 libpangoft2-1.0-0 libharfbuzz-subset0 fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --disable-pip-version-check -r requirements.txt

COPY server.py .
COPY analysis analysis
COPY backend backend
# Compiled once here, not at every start: a small server needs long for it
RUN python -m compileall -q .

RUN useradd --create-home greencheck
USER greencheck

ENV PYTHONUNBUFFERED=1 HOST=0.0.0.0 PORT=8000 TRACE_DIR=/tmp/traces
# A container is mostly run where everybody can reach it, so it starts with
# limits. DEPLOYMENT.md says what they do. An empty value switches one off.
ENV CHECKS_PER_VISITOR_PER_HOUR=5 CHECKS_PER_DAY=50 LIST_REPORTS=false
EXPOSE 8000
CMD ["python", "server.py"]
