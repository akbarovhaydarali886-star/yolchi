"""Gateway testlari: Node.js servisi o'rniga httpx.MockTransport ishlatiladi."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main


@pytest.fixture
def gateway():
    calls: list[httpx.Request] = []
    state = {"handler": lambda req: httpx.Response(200, json={"ok": True, "path": req.url.path})}

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return state["handler"](request)

    main._cache.clear()
    main._hits.clear()
    with TestClient(main.app) as client:
        main.app.state.http = httpx.AsyncClient(
            base_url="http://node", transport=httpx.MockTransport(handler),
            headers={"x-internal-key": main.INTERNAL_KEY},
        )
        yield client, calls, state


def test_forwards_with_internal_key_and_request_id(gateway):
    client, calls, _ = gateway
    r = client.get("/api/routes?transport=bus", headers={"x-request-id": "abc123"})
    assert r.status_code == 200
    assert r.headers["x-request-id"] == "abc123"
    assert calls[0].url.path == "/routes"
    assert calls[0].headers["x-internal-key"] == main.INTERNAL_KEY
    assert calls[0].headers["x-request-id"] == "abc123"


def test_reference_data_is_cached(gateway):
    client, calls, _ = gateway
    assert client.get("/api/regions").headers["x-cache"] == "MISS"
    assert client.get("/api/regions").headers["x-cache"] == "HIT"
    assert len(calls) == 1


def test_invalid_booking_never_reaches_node(gateway):
    client, calls, _ = gateway
    r = client.post("/api/bookings", json={"tripId": 1, "classCode": "ECO", "seats": 10,
                                           "passenger": {"fullName": "Ali Valiyev", "phone": "12345"}})
    assert r.status_code == 422
    fields = {d["field"] for d in r.json()["error"]["details"]}
    assert {"seats", "passenger.phone"} <= fields
    assert calls == []


def test_phone_is_normalized(gateway):
    client, calls, _ = gateway
    r = client.post("/api/bookings", json={"tripId": 1, "classCode": "ECO", "seats": 1,
                                           "passenger": {"fullName": "  Ali   Valiyev ", "phone": "998 90 123-45-67"}})
    assert r.status_code == 200
    import json
    sent = json.loads(calls[0].content)
    assert sent["passenger"] == {"fullName": "Ali Valiyev", "phone": "+998901234567"}


def test_same_city_search_rejected(gateway):
    client, calls, _ = gateway
    r = client.get("/api/search", params={"from": "Toshkent", "to": "toshkent", "date": "2026-12-20"})
    assert r.status_code == 400
    assert calls == []


def test_node_errors_pass_through(gateway):
    client, _, state = gateway
    state["handler"] = lambda req: httpx.Response(409, json={"error": {"message": "Bo'sh joy yetarli emas"}})
    r = client.get("/api/trips/5")
    assert r.status_code == 409
    assert r.json()["error"]["message"] == "Bo'sh joy yetarli emas"


def test_node_down_returns_503(gateway):
    client, _, state = gateway

    def boom(req):
        raise httpx.ConnectError("refused", request=req)

    state["handler"] = boom
    r = client.get("/api/departures")
    assert r.status_code == 503


def test_booking_rate_limit(gateway):
    client, _, _ = gateway
    body = {"tripId": 1, "classCode": "ECO", "seats": 1, "passenger": {"fullName": "Ali Valiyev", "phone": "+998901234567"}}
    codes = [client.post("/api/bookings", json=body).status_code for _ in range(main.BOOKING_LIMIT_PER_MIN + 1)]
    assert codes[-1] == 429


def test_register_validates_and_normalizes(gateway):
    client, calls, _ = gateway
    bad = client.post("/api/auth/register", json={"fullName": "Ali", "phone": "123", "password": "qisqa"})
    assert bad.status_code == 422
    assert {d["field"] for d in bad.json()["error"]["details"]} >= {"phone", "password"}
    weak = client.post("/api/auth/register", json={"fullName": "Ali Valiyev", "phone": "+998901234567", "password": "faqatharflar"})
    assert weak.status_code == 422
    assert calls == []

    ok = client.post("/api/auth/register", json={"fullName": " Ali  Valiyev ", "phone": "998 90 123 45 67", "password": "parol1234"})
    assert ok.status_code == 200
    import json as _json
    sent = _json.loads(calls[0].content)
    assert sent == {"fullName": "Ali Valiyev", "phone": "+998901234567", "password": "parol1234"}


def test_authorization_header_is_forwarded_and_not_cached(gateway):
    client, calls, _ = gateway
    client.get("/api/auth/me", headers={"authorization": "Bearer abc.def.ghi"})
    client.get("/api/auth/me", headers={"authorization": "Bearer abc.def.ghi"})
    assert len(calls) == 2
    assert calls[0].headers["authorization"] == "Bearer abc.def.ghi"


def test_login_is_rate_limited(gateway):
    client, _, _ = gateway
    body = {"phone": "+998901234567", "password": "x"}
    codes = [client.post("/api/auth/login", json=body).status_code for _ in range(main.AUTH_LIMIT_PER_MIN + 1)]
    assert codes[-1] == 429
    assert codes[0] == 200
