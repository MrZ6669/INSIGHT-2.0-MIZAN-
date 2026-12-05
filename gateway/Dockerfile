# Gateway image: build context is the repo root (it needs shared/patterns.py).
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
      tesseract-ocr tesseract-ocr-fra tesseract-ocr-ara \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY gateway/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
COPY shared ./shared
COPY gateway ./gateway
RUN useradd --uid 10001 --no-create-home gateway && mkdir -p /srv/raw && chown gateway /srv/raw
USER gateway
EXPOSE 8001
CMD ["uvicorn", "gateway.server:app", "--host", "0.0.0.0", "--port", "8001"]
