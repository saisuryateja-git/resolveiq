from typing import Any


class AppError(Exception):
    """Application error with a stable code the frontend can rely on."""

    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        fields: list[dict[str, str]] | None = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.fields = fields

    def detail(self) -> dict[str, Any]:
        payload: dict[str, Any] = {"code": self.code, "message": self.message}
        if self.fields:
            payload["fields"] = self.fields
        return payload


def not_found(message: str = "The requested resource was not found.") -> AppError:
    return AppError(404, "NOT_FOUND", message)


def forbidden(message: str = "You do not have permission to do this.") -> AppError:
    return AppError(403, "FORBIDDEN", message)


def conflict(message: str, code: str = "CONFLICT") -> AppError:
    return AppError(409, code, message)


def invalid_transition(message: str) -> AppError:
    return AppError(409, "INVALID_STATE_TRANSITION", message)


def invalid_state(message: str) -> AppError:
    return AppError(409, "INVALID_STATE", message)


def validation_error(message: str, fields: list[dict[str, str]] | None = None) -> AppError:
    return AppError(422, "VALIDATION_ERROR", message, fields)


def ai_unavailable(
    message: str = "The AI analysis service is unavailable. Try again later.",
) -> AppError:
    return AppError(503, "AI_SERVICE_UNAVAILABLE", message)
