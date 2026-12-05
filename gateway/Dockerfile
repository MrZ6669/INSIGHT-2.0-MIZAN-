# Gateway image: build context is the repo root (it needs shared/patterns.py).
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY gateway/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
COPY shared ./shared
COPY gateway ./gateway
RUN useradd --uid 10001 --no-create-home gateway
USER gateway
EXPOSE 8001
CMD ["uvicorn", "gateway.server:app", "--host", "0.0.0.0", "--port", "8001"]
