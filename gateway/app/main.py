"""
Yo'lchi API Gateway (Python / FastAPI)

Brauzer so'rovni shu yerga yuboradi. Gateway:
  1. so'rovni tekshiradi (Pydantic validatsiya),
  2. X-Request-ID beradi, jurnal yozadi, rate-limit qiladi,
  3. ma'lumotnoma javoblarini qisqa muddat keshlaydi,
  4. so'rovni ichki kalit bilan Node.js core servisiga uzatadi
  5. va Node.js qaytargan javobni mijozga beradi.
"""

from __future__ import annotations

import logging
import os
import re
import time
import uuid
from collections import defaultdict, deque
from contextlib import asynccontextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Annotated, Any, Literal

import httpx
from fastapi import FastAPI, HTTPException, Path, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

NODE_URL = os.getenv("NODE_SERVICE_URL", "http://127.0.0.1:4000")
INTERNAL_KEY = os.getenv("INTERNAL_KEY", "dev-internal-key")
CACHE_TTL = float(os.getenv("CACHE_TTL_SECONDS", "60"))
BOOKING_LIMIT_PER_MIN = int(os.getenv("BOOKING_LIMIT_PER_MIN", "10"))
AUTH_LIMIT_PER_MIN = int(os.getenv("AUTH_LIMIT_PER_MIN", "10"))
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5180,http://127.0.0.1:5180").split(",")
# Bepul hostingda uxlab qolgan Node servis ~50 s da uyg'onadi: u yerda bu qiymat kattaroq qo'yiladi
# Toshkent vaqti (UTC+5, yozgi vaqt yo'q): server qaysi zonada bo'lishidan qat'i nazar
TASHKENT = timezone(timedelta(hours=5))
NODE_TIMEOUT = float(os.getenv("NODE_TIMEOUT_SECONDS", "10"))

logging.basicConfig(level=logging.INFO, format="[gateway] %(message)s")
log = logging.getLogger("gateway")

Transport = Literal["bus", "train", "plane"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http = httpx.AsyncClient(
        base_url=NODE_URL,
        timeout=httpx.Timeout(NODE_TIMEOUT, connect=min(3.0, NODE_TIMEOUT)),
        headers={"x-internal-key": INTERNAL_KEY},
    )
    log.info("Node core servis manzili: %s", NODE_URL)
    yield
    await app.state.http.aclose()


app = FastAPI(
    title="Yo'lchi API Gateway",
    version="1.0.0",
    description=(
        "Avtobus, poyezd va samolyot chiptalari. Python gateway so'rovni qabul qiladi, "
        "Node.js core servis javobni hisoblab qaytaradi."
    ),
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Upstream-Time", "X-Cache"],
)


# ------------------------------------------------------------------ middleware
@app.middleware("http")
async def request_context(request: Request, call_next):
    request_id = request.headers.get("x-request-id") or uuid.uuid4().hex[:12]
    request.state.request_id = request_id
    start = time.perf_counter()
    response = await call_next(request)
    elapsed = (time.perf_counter() - start) * 1000
    response.headers["X-Request-ID"] = request_id
    log.info("%s %s %s %s %.1fms", request_id, request.method, request.url.path, response.status_code, elapsed)
    return response


# ------------------------------------------------------------------ kesh va rate-limit
_cache: dict[str, tuple[float, int, Any]] = {}
_hits: dict[str, deque[float]] = defaultdict(deque)


def _rate_limited(key: str, limit: int, window: float = 60.0) -> bool:
    now = time.monotonic()
    q = _hits[key]
    while q and now - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(now)
    return False


# ------------------------------------------------------------------ Node'ga uzatish
async def forward(
    request: Request,
    method: str,
    path: str,
    params: dict[str, Any] | None = None,
    json: Any = None,
    cache: bool = False,
) -> JSONResponse:
    clean = {k: v for k, v in (params or {}).items() if v is not None}
    key = f"{path}?{sorted(clean.items())}"
    if cache and (hit := _cache.get(key)) and hit[0] > time.monotonic():
        return JSONResponse(hit[2], status_code=hit[1], headers={"X-Cache": "HIT"})

    headers = {"x-request-id": request.state.request_id}
    # Foydalanuvchi tokeni Node'ga o'zgarishsiz uzatiladi (tekshirish Node'da)
    if auth := request.headers.get("authorization"):
        headers["authorization"] = auth
    start = time.perf_counter()
    try:
        upstream = await request.app.state.http.request(
            method, path, params=clean, json=json, headers=headers,
        )
    except httpx.TransportError:
        raise HTTPException(503, "Node.js core servisi javob bermayapti. U ishga tushganini tekshiring.")
    elapsed = (time.perf_counter() - start) * 1000

    body = upstream.json()
    if cache and upstream.status_code == 200:
        _cache[key] = (time.monotonic() + CACHE_TTL, 200, body)
    return JSONResponse(
        body,
        status_code=upstream.status_code,
        headers={"X-Upstream-Time": f"{elapsed:.1f}ms", "X-Cache": "MISS" if cache else "BYPASS"},
    )


@app.exception_handler(HTTPException)
async def http_error(_request: Request, exc: HTTPException):
    return JSONResponse({"error": {"message": exc.detail}}, status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def validation_error(_request: Request, exc: RequestValidationError):
    errors = [
        {"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"].removeprefix("Value error, ")}
        for e in exc.errors()
    ]
    return JSONResponse(
        {"error": {"message": errors[0]["message"] if errors else "So'rov noto'g'ri", "details": errors}},
        status_code=422,
    )


# ------------------------------------------------------------------ modellar
PHONE_RE = re.compile(r"^\+998\d{9}$")


class Passenger(BaseModel):
    fullName: str = Field(min_length=3, max_length=80, examples=["Aliyev Vali"])
    phone: str = Field(examples=["+998901234567"])

    @field_validator("fullName")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("Ism-familiya kamida 3 ta belgidan iborat bo'lsin")
        return v

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, v: str) -> str:
        digits = re.sub(r"[^\d+]", "", v)
        if digits.startswith("998"):
            digits = "+" + digits
        if not PHONE_RE.match(digits):
            raise ValueError("Telefon raqami +998XXXXXXXXX ko'rinishida bo'lsin")
        return digits


class BookingIn(BaseModel):
    tripId: int = Field(gt=0)
    classCode: str = Field(pattern=r"^[A-Z]{2,4}$", examples=["ECO"])
    seats: int = Field(ge=1, le=6, default=1)
    fromSeq: int | None = Field(default=None, ge=0, description="Poyezd segmenti: chiqish bekati tartib raqami")
    toSeq: int | None = Field(default=None, ge=1, description="Poyezd segmenti: tushish bekati tartib raqami")
    passenger: Passenger


def _normalize_phone(v: str) -> str:
    digits = re.sub(r"[^\d+]", "", v)
    if digits.startswith("998"):
        digits = "+" + digits
    if not PHONE_RE.match(digits):
        raise ValueError("Telefon raqami +998XXXXXXXXX ko'rinishida bo'lsin")
    return digits


class RegisterIn(BaseModel):
    fullName: str = Field(min_length=3, max_length=80, examples=["Aliyev Vali"])
    phone: str = Field(examples=["+998901234567"])
    password: str = Field(min_length=8, max_length=72, examples=["kamida-8-belgi"])

    @field_validator("fullName")
    @classmethod
    def clean_name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 3:
            raise ValueError("Ism kamida 3 ta belgidan iborat bo'lsin")
        return v

    @field_validator("phone")
    @classmethod
    def phone_ok(cls, v: str) -> str:
        return _normalize_phone(v)

    @field_validator("password")
    @classmethod
    def strong_enough(cls, v: str) -> str:
        if not (re.search(r"[A-Za-z]", v) and re.search(r"\d", v)):
            raise ValueError("Parolda kamida bitta harf va bitta raqam bo'lsin")
        return v


class LoginIn(BaseModel):
    phone: str = Field(examples=["+998901234567"])
    password: str = Field(min_length=1, max_length=72)

    @field_validator("phone")
    @classmethod
    def phone_ok(cls, v: str) -> str:
        return _normalize_phone(v)


class RegionIn(BaseModel):
    regionCode: str = Field(pattern=r"^[A-Za-z]{3}$", examples=["SAM"])


Code = Annotated[str, Path(pattern=r"^[A-Za-z0-9-]{2,16}$")]
Near = Annotated[str | None, Query(pattern=r"^-?\d+(\.\d+)?,-?\d+(\.\d+)?$", description="lat,lng")]


# ------------------------------------------------------------------ endpointlar
@app.get("/api/health", tags=["tizim"])
async def health(request: Request):
    try:
        r = await request.app.state.http.get("/health", headers={"x-request-id": request.state.request_id})
        node = r.json()
    except httpx.TransportError:
        node = {"status": "down"}
    return {"gateway": "ok", "node": node.get("status"), "time": datetime.now(TASHKENT).strftime("%Y-%m-%d %H:%M:%S")}


def _auth_guard(request: Request) -> None:
    client = request.client.host if request.client else "unknown"
    if _rate_limited(f"auth:{client}", AUTH_LIMIT_PER_MIN):
        raise HTTPException(429, "Juda ko'p urinish. Bir daqiqadan keyin qayta urinib ko'ring.")


@app.post("/api/auth/register", tags=["foydalanuvchi"], status_code=201, summary="Ro'yxatdan o'tish")
async def register(request: Request, body: RegisterIn):
    _auth_guard(request)
    return await forward(request, "POST", "/auth/register", json=body.model_dump())


@app.post("/api/auth/login", tags=["foydalanuvchi"], summary="Kirish (token qaytaradi)")
async def login(request: Request, body: LoginIn):
    _auth_guard(request)
    return await forward(request, "POST", "/auth/login", json=body.model_dump())


@app.get("/api/auth/me", tags=["foydalanuvchi"], summary="Joriy foydalanuvchi")
async def me(request: Request):
    return await forward(request, "GET", "/auth/me")


@app.put("/api/auth/me/region", tags=["foydalanuvchi"], summary="Hududni tanlash")
async def set_region(request: Request, body: RegionIn):
    return await forward(request, "PUT", "/auth/me/region", json={"regionCode": body.regionCode.upper()})


@app.get("/api/me/bookings", tags=["foydalanuvchi"], summary="Mening bronlarim")
async def my_bookings(request: Request):
    return await forward(request, "GET", "/me/bookings")


@app.get("/api/stats", tags=["tizim"])
async def stats(request: Request):
    return await forward(request, "GET", "/stats")


@app.get("/api/regions", tags=["hududlar"])
async def regions(request: Request):
    return await forward(request, "GET", "/regions", cache=True)


@app.get("/api/regions/{code}", tags=["hududlar"])
async def region(request: Request, code: Code):
    return await forward(request, "GET", f"/regions/{code}", cache=True)


@app.get("/api/stations", tags=["joylar"], summary="Aeroportlar, temir yo'l va avtovokzallar")
async def stations(
    request: Request,
    type: Literal["bus", "train", "airport"] | None = None,
    region: str | None = None,
    district: str | None = None,
    scope: Literal["local", "foreign"] | None = None,
    near: Near = None,
    limit: Annotated[int | None, Query(ge=1, le=200)] = None,
):
    params = dict(type=type, region=region, district=district, scope=scope, near=near, limit=limit)
    return await forward(request, "GET", "/stations", params, cache=near is None)


@app.get("/api/offices", tags=["joylar"], summary="Aviakassalar va chipta kassalari")
async def offices(
    request: Request,
    type: Literal["avia", "rail", "bus"] | None = None,
    region: str | None = None,
    district: str | None = None,
    near: Near = None,
    limit: Annotated[int | None, Query(ge=1, le=200)] = None,
):
    params = dict(type=type, region=region, district=district, near=near, limit=limit)
    return await forward(request, "GET", "/offices", params, cache=near is None)


@app.get("/api/cities", tags=["joylar"])
async def cities(request: Request, transport: Transport | None = None):
    return await forward(request, "GET", "/cities", {"transport": transport}, cache=True)


@app.get("/api/routes", tags=["yo'nalishlar"])
async def routes(
    request: Request,
    transport: Transport | None = None,
    category: Literal["region", "district", "country", "domestic", "rail"] | None = None,
):
    return await forward(request, "GET", "/routes", {"transport": transport, "category": category}, cache=True)


@app.get("/api/routes/{code}", tags=["yo'nalishlar"])
async def route(request: Request, code: Code):
    return await forward(request, "GET", f"/routes/{code}", cache=True)


@app.get("/api/routes/{code}/trips", tags=["reyslar"])
async def route_trips(request: Request, code: Code, date: date | None = None):
    return await forward(request, "GET", f"/routes/{code}/trips", {"date": date and date.isoformat()})


@app.get("/api/search", tags=["reyslar"], summary="Shaharlar bo'yicha reys qidirish")
async def search(
    request: Request,
    from_: Annotated[str, Query(alias="from", min_length=2, max_length=40)],
    to: Annotated[str, Query(min_length=2, max_length=40)],
    date: date,
    transport: Transport | None = None,
):
    if from_.strip().lower() == to.strip().lower():
        raise HTTPException(400, "Jo'nash va borish shahri bir xil bo'lmasin")
    params = {"from": from_, "to": to, "date": date.isoformat(), "transport": transport}
    return await forward(request, "GET", "/search", params)


@app.get("/api/departures", tags=["reyslar"], summary="Eng yaqin jo'nashlar tablosi")
async def departures(
    request: Request,
    limit: Annotated[int, Query(ge=1, le=50)] = 12,
    transport: Transport | None = None,
):
    return await forward(request, "GET", "/departures", {"limit": limit, "transport": transport})


@app.get("/api/trips/{trip_id}", tags=["reyslar"])
async def trip(
    request: Request,
    trip_id: Annotated[int, Path(gt=0)],
    fromSeq: Annotated[int | None, Query(ge=0)] = None,
    toSeq: Annotated[int | None, Query(ge=1)] = None,
):
    return await forward(request, "GET", f"/trips/{trip_id}", {"fromSeq": fromSeq, "toSeq": toSeq})


@app.post("/api/bookings", tags=["bron"], status_code=201)
async def create_booking(request: Request, body: BookingIn):
    client = request.client.host if request.client else "unknown"
    if _rate_limited(f"book:{client}", BOOKING_LIMIT_PER_MIN):
        raise HTTPException(429, "Juda ko'p urinish. Bir daqiqadan keyin qayta urinib ko'ring.")
    if body.fromSeq is not None and body.toSeq is not None and body.fromSeq >= body.toSeq:
        raise HTTPException(400, "Tushish bekati chiqish bekatidan keyin bo'lishi kerak")
    return await forward(request, "POST", "/bookings", json=body.model_dump(exclude_none=True))


@app.get("/api/bookings/{code}", tags=["bron"])
async def get_booking(request: Request, code: Code):
    return await forward(request, "GET", f"/bookings/{code}")


@app.post("/api/bookings/{code}/cancel", tags=["bron"])
async def cancel_booking(request: Request, code: Code):
    return await forward(request, "POST", f"/bookings/{code}/cancel")
