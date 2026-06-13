# SERO Quality Assurance & Test Report

This document reports on the test coverage, execution outputs, testing environments, and offline validation strategies implemented in **Smart Emergency Response Optimizer (SERO)**.

---

## 1. Test Execution Summary

The test suite runs using `pytest` inside the Python virtual environment:

```
============================= test session starts =============================
platform win32 -- Python 3.14.2, pytest-9.0.3, pluggy-1.6.0
rootdir: C:\Users\rahul\Desktop\VSCode_Projects\Smart Emergency Response Optimizer\backend
plugins: anyio-4.12.0
collected 11 items

tests\test_auth.py ...                                                   [ 27%]
tests\test_dispatch.py ....                                              [ 63%]
tests\test_ml.py ....                                                    [100%]

======================= 11 passed in 6.43s =======================
```

All 11 unit and integration tests passed successfully.

---

## 2. Test Architecture & Coverage Breakdown

| Test File | Covered Modules | Assertions verified | Database Mock Strategy |
|---|---|---|---|
| **test_auth.py** | `auth_service.py` | Password hashing, JWT decoding claims, TOTP drifts, dev bypasses. | None (pure unit tests) |
| **test_dispatch.py** | `pathfinding.py`, `dispatch_service.py` | A*/Dijkstra paths, road blockages, match scoring, drone dispatches, QR handoffs. | SQL: In-memory SQLite DB.<br>NoSQL: mocked `mongo_db` client. |
| **test_ml.py** | `train.py`, `inference.py` | synthetic data shapes, RF training, model persist paths, hotspot predictions, sigmoid hospital load scores. | Custom `tmp_path` model directories. |

### Database Mocking Strategies
- **In-Memory SQLite**: To keep tests fast and isolated, a temporary SQLite instance is initialized, seeded, and torn down for each test run.
- **NoSQL Mocking**: The MongoDB client is patched during test execution using `unittest.mock.MagicMock` to intercept calls to `audit_logs.insert_one()`. This prevents database side-effects and validates audit logging behavior.

---

## 3. PWA Offline & Service Worker Testing

### Verification Procedure
1. **Network Interception**: The service worker (`sw.js`) intercepts outgoing requests when the client is offline.
2. **Local Storage Queueing**: If a responder updates their status while offline, the request is intercepted and stored in `IndexedDB`/`LocalStorage`.
3. **Automatic Synchronization**: Once the browser detects that connection is restored (`window.addEventListener('online')`), the service worker processes the queue and sends the accumulated updates to the backend.
4. **Validation**: Verified by toggling the browser devtools to Offline mode, triggering a status update, confirming that the request is queued locally, and verifying that the update is sent to the backend once the network is restored.

---

## 4. Known Testing Limitations

- **WebSocket Mocking**: WebSockets are tested using mock connections. End-to-end load testing of WebSocket connections is conducted in staging environments.
- **Physical Edge Emulation**: Pathfinding tests use simulated GPS grids. Live edge pathing is validated in staging environments using virtual location emulators.
