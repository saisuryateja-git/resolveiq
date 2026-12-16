"""Structured logging helpers that redact potential secret tokens."""

from __future__ import annotations

import logging
import re

_SECRET_PATTERN = re.compile(
    r"(?i)(api[_-]?key|authorization|bearer|x-goog-api-key)\s*[:=]\s*([^\s,;\"']+)"
)


class SecretRedactingFilter(logging.Filter):
    """Scrub API keys or bearer tokens if accidentally formatted into log messages."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _SECRET_PATTERN.sub(r"\1=[REDACTED]", record.msg)
        if record.args:
            redacted = []
            for arg in record.args if isinstance(record.args, tuple) else (record.args,):
                if isinstance(arg, str):
                    redacted.append(_SECRET_PATTERN.sub(r"\1=[REDACTED]", arg))
                else:
                    redacted.append(arg)
            record.args = tuple(redacted)
        return True


def configure_logging(level: str = "INFO") -> logging.Logger:
    """Configure root logger for the AI engine without exposing secrets."""
    logger = logging.getLogger("resolveiq.ai_engine")
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(
            logging.Formatter("%(asctime)s | %(levelname)s | %(name)s | %(message)s")
        )
        handler.addFilter(SecretRedactingFilter())
        logger.addHandler(handler)
    logger.setLevel(getattr(logging, level.upper(), logging.INFO))
    logger.propagate = False
    return logger
