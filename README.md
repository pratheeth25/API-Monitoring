# TravelBook and APIWatch

Two MERN apps. TravelBook lets users search bus trips and book seats. APIWatch checks HTTP endpoints and displays uptime and response times.

## Setup

Use Node.js 22.12 or newer, a MongoDB replica set such as Atlas, and a local Redis server. Start Redis before running the backends.

From PowerShell, install dependencies in each project:

```powershell
Set-Location C:\api
npm.cmd --prefix travel-booking/backend ci
npm.cmd --prefix travel-booking/frontend ci
npm.cmd --prefix api-monitoring/backend ci
npm.cmd --prefix api-monitoring/frontend ci
```

In each backend, copy `.env.example` to `.env` if it does not already exist. Set `MONGODB_URI` to the correct database and use a different `JWT_SECRET` of at least 32 characters for each app. The default Redis address is in the templates.

| Backend | Database |
| --- | --- |
| TravelBook | `travel_booking_db` |
| APIWatch | `api_monitoring_db` |

To add seven sample trips to a fresh database, run `npm.cmd --prefix travel-booking/backend run seed`.

## Run locally

From `C:\api`, run each command in a separate PowerShell tab:

```powershell
npm.cmd --prefix travel-booking/backend run dev
npm.cmd --prefix travel-booking/frontend run dev
npm.cmd --prefix api-monitoring/backend run dev
npm.cmd --prefix api-monitoring/frontend run dev
npm.cmd --prefix api-monitoring/backend run scheduler
npm.cmd --prefix api-monitoring/backend run worker
```

Open [TravelBook](http://localhost:5173) and [APIWatch](http://localhost:5174). Register separately in each app. In APIWatch, add `http://127.0.0.1:5000/api/health` and click **Check now** to test the integration.

## Test

```powershell
npm.cmd --prefix travel-booking/backend test
npm.cmd --prefix api-monitoring/backend test
```
