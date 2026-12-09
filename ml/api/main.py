import logging
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from ml.api.routes import router
from ml.api.schemas import ErrorDetail, ErrorResponse

app = FastAPI()
logger = logging.getLogger(__name__)


@app.exception_handler(RequestValidationError)
async def request_validation_error(_request: Request, _exc: RequestValidationError):
    detail = ErrorDetail(
        code="INVALID_REQUEST", message="The request does not match the ML API contract."
    )
    return JSONResponse(
        status_code=HTTPStatus.UNPROCESSABLE_ENTITY,
        content=ErrorResponse(detail=detail).model_dump(),
    )


@app.exception_handler(Exception)
async def unexpected_error(_request: Request, exc: Exception):
    logger.error("Unexpected ML API failure", exc_info=exc)
    detail = ErrorDetail(code="ML_INTERNAL_ERROR", message="The ML service could not complete the request.")
    return JSONResponse(
        status_code=HTTPStatus.INTERNAL_SERVER_ERROR,
        content=ErrorResponse(detail=detail).model_dump(),
    )


# Enable CORS for NestJS backend and React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/", tags=["Health"])
@app.get("/health", tags=["Health"])
def health_check():
    """Health check endpoint to verify ML service status."""
    return {
        "status": "healthy",
        "service": "hirelens-ml-api",
        "version": "1.0.0",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("ml.api.main:app", host="0.0.0.0", port=8000, reload=True)
