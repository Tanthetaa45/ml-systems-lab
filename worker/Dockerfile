FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
COPY requirements.txt .
# On Linux, PyPI's default torch wheel bundles CUDA libraries; the CPU index keeps the image small.
RUN pip install --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt

COPY pyproject.toml .
COPY src ./src
RUN pip install --no-deps .

# The container has no .git directory, so the commit is injected at build time
# and recorded in every reproducibility manifest.
ARG GIT_COMMIT=unknown
ENV GIT_COMMIT=${GIT_COMMIT}

RUN useradd --system --uid 10001 app
USER app
EXPOSE 8000
CMD ["python", "-m", "mlsl_worker"]
