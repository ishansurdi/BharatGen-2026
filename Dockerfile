# Sahayak on a Hugging Face Docker Space (port 7860).
# Records and vectors are not in the image: they live in the Space's storage bucket, mounted at /data.
FROM python:3.11-slim

# git: needed by the Space's Dev Mode
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 user
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=user backend ./backend
COPY --chown=user frontend ./frontend
COPY --chown=user data/curated ./data/curated
COPY --chown=user config.yaml ./
COPY --chown=user deploy/start.sh ./start.sh
RUN chmod +x start.sh && chown user /app /app/data

USER user
ENV PYTHONUNBUFFERED=1
EXPOSE 7860
CMD ["./start.sh"]
