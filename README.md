# Sajag: Deep Learning for Driver Fatigue and Risky-Driving Detection

**Deep Learning course project**

> *Sajag* (सजग) means "alert" in Hindi. Sajag is an AI co-driver that runs on one smartphone. It watches the driver **and** the drive, combines both into one live risk score, and warns the driver before a lapse becomes a crash.

---

## Problem

- India recorded about **4.88 lakh road accidents and 1.77 lakh deaths in 2024**, roughly 20 deaths every hour (MoRTH, *Road Accidents in India 2024*).
- Over-speeding is linked to about **70%** of road deaths; expert consensus puts **15–20%** of transport accidents down to fatigue (PMC5299817).
- Camera-based driver monitoring ships mostly in premium cars. Most drivers have no system that warns them in time.

**Goal:** detect drowsiness, distraction and risky driving in real time on an ordinary phone, using deep learning models that run fully on the device.

## What it does

| Module | Input | Detects |
| :--- | :--- | :--- |
| **1 · Fatigue & distraction** | Front camera | Long blinks (PERCLOS), micro-sleeps, yawns, head nods, looking away or at the phone |
| **2 · Risky driving** | Accelerometer, gyroscope, GPS | Harsh braking (< −0.4 g), rapid acceleration (> +0.3 g), sharp turns and swerves (> 0.4 g), speeding vs the OpenStreetMap limit |
| **3 · Risk score & alerts** | Both | One **0–100 Driver Risk Score** that escalates: soft beep → loud alarm + vibration → rest-stop suggestion → SOS to family / fleet. Voice in **Hindi, Kannada and English**, a big **I'M OK** button, and a **10-second personal calibration**. |

**Fusion:** a sleepy driver who is also swerving is an emergency, not two separate beeps. Sajag scores both signals together, and high alarms need both to agree, which cuts false alarms (with a narrow override for micro-sleeps at speed).

**Personalisation:** Sajag learns each driver's normal blink rate, blink length and eye shape over trips, recognises who is driving from a face embedding, and adapts its cut-offs to that driver.

**Privacy:** all inference runs on the phone, offline. Only scores and events are synced. **Video never leaves the phone.**

---

## Deep learning models

| Model | Task | Architecture | Data | Result (held-out) |
| :--- | :--- | :--- | :--- | :--- |
| Eye state | Open vs closed eye from a 64×64 eye crop | MobileNetV2 (α 0.75), ImageNet transfer learning: frozen head training, then fine-tuning the top 80 layers | MRL Eye, split by person (20 / 8 / 9 subjects) | Accuracy 0.941, F1 0.949, AUC 0.986; with 30-image personal calibration 0.955 accuracy, FPR 0.039 |
| Yawn | Yawning vs not from a 96×96 mouth crop | MobileNetV2 (α 0.35), transfer learning | NTHU-DDD, leave-one-person-out | Accuracy 0.949, F1 0.767, AUC 0.969 (the app uses the MAR rule, as only 4 subjects were available) |
| Driving events | 5 classes (normal, harsh brake, rapid accel, sharp turn, swerve) from 2 s IMU windows | 1D-CNN, 24,357 parameters, uint8 quantised to 45 KB | Ferreira driverBehaviorDataset, leave-one-trip-out | Macro-F1 0.73 vs 0.32 for threshold rules |
| Face embedding | Recognise which driver is at the wheel | Pretrained ResNet-34-style FaceRecognitionNet (128-d embedding) | Pretrained (dlib / face-api.js) | Used as is, no training |
| Face landmarks | 478 facial landmarks for EAR, MAR and head pose | MediaPipe Face Landmarker | Pretrained | Used as is |

All trained models are exported to TensorFlow.js (graph models) and run in the browser. Training notebooks, reports and model cards: [`ml/`](ml/) and [`docs/MODELS_AND_TRAINING.md`](docs/MODELS_AND_TRAINING.md). Metrics come from `ml/reports/*.json`.

---

## Architecture at a glance

```mermaid
flowchart LR
    Cam["Front camera"] --> Face["Face landmarks + MobileNetV2"] --> F["Fatigue score"]
    IMU["IMU + GPS"] --> Mot["Axis fix → 1D-CNN + rules"] --> D["Driving score"]
    F --> R["Driver Risk Score 0–100"]
    D --> R
    R --> A["Alert ladder"]
    R -- "scores only" --> B["FastAPI backend"] --> Dash["Fleet / family dashboard"]
```

Full details: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Repository layout

| Folder | What | Stack |
| :--- | :--- | :--- |
| `ml/` | Datasets, training, quantised export | Python, TensorFlow / Keras, OpenCV |
| `app/` | Driver phone app (offline web app) | React, TypeScript, MediaPipe, TensorFlow.js |
| `backend/` | Ingest, trips, SOS, dashboard APIs | FastAPI, SQLite (Postgres-ready) |
| `dashboard/` | Fleet / family web dashboard | React, Chart.js, Leaflet + OSM |
| `docs/` | Design, specification and evaluation | Markdown |
| `replays/` | Sample replay sessions for testing | WebM + JSONL |
| `scripts/` | Replay evaluation and sensor-log tools | Python |

---

## Quick start

```bash
# 1. Backend (FastAPI + SQLite)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env            # DATABASE_URL=sqlite:///./sajag.db
uvicorn app.main:app --reload --port 8000
python -m app.cli create-viewer --kind fleet --name "Demo Fleet"   # prints a viewer token + invite code
pytest -q

# 2. Driver app (needs HTTPS for camera + motion sensors on a phone)
cd app
npm install                     # also downloads the MediaPipe face model (postinstall)
npm run dev                     # serves https://<LAN-IP>:5173 with a self-signed cert; open it on the phone
npm test                        # detector, fusion, ladder and engine unit tests

# 3. Dashboard (fleet / family)
cd backend && python -m app.seed  # synthetic demo fleet; prints a viewer token
cd dashboard
npm install
npm run dev                     # http://localhost:5174, sign in with the viewer token

# 4. ML reference + fixtures
python ml/reference/features.py --write-fixtures
```

Model training runs in Google Colab: see [`ml/README.md`](ml/README.md).

### Deploy

| Part | Where | How |
| :-- | :-- | :-- |
| Driver app | Vercel (static, HTTPS) | Project root `app/`; `app/vercel.json` sets the build. Set `VITE_API_URL` to the backend URL. |
| Dashboard | Vercel (static) | Project root `dashboard/`; set `VITE_API_URL`. |
| Backend | Vercel Python function (`backend/app/main.py`) | Project root `backend/`. Set `DATABASE_URL` to a Postgres URL (for Supabase use the session pooler URL); without it the API uses a temporary SQLite file in `/tmp` that resets. Set `CORS_ORIGINS` or `CORS_ORIGIN_REGEX` for the app and dashboard URLs. The build step (`backend/vercel_build.py`) creates the tables and, with `SEED_DEMO=1`, `SEED_VIEWER_TOKEN` and `SEED_INVITE_CODE`, seeds the synthetic demo fleet once. Locally: `python -m app.seed`. |

### Try it without driving
Open the app → **Replay** → pick a sample session from `replays/` (for example `S7 drowsy + swerving`). The full pipeline, alerts and SOS run exactly as they would in a car. See [`docs/DEMO_AND_EVALUATION.md`](docs/DEMO_AND_EVALUATION.md).

---

## Documentation

| Doc | Read it for |
| :--- | :--- |
| [`AGENTS.md`](AGENTS.md) | Rules for contributors: stack, conventions, privacy, repo structure |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | On-device pipeline, replay abstraction, sync, backend, future in-car version |
| [`docs/SPECIFICATION.md`](docs/SPECIFICATION.md) | Data models, REST API, database and on-device schemas, replay format |
| [`docs/MODELS_AND_TRAINING.md`](docs/MODELS_AND_TRAINING.md) | Datasets, model design, training, quantised export, model cards |
| [`docs/SCORING_AND_ALERTS.md`](docs/SCORING_AND_ALERTS.md) | EAR / PERCLOS / MAR / head pose, driving rules, risk score, alert ladder |
| [`docs/ADVANCED_INTELLIGENCE.md`](docs/ADVANCED_INTELLIGENCE.md) | Personal baseline, fatigue trend, context, adaptive alerts, driver recognition |
| [`docs/DEMO_AND_EVALUATION.md`](docs/DEMO_AND_EVALUATION.md) | Safe testing, replay mode, scenario library, evaluation plan, demo walkthrough |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Workstreams, status and future work |

---

## Future work

- **Sequence models:** LSTM / GRU or a TCN over per-frame eye-state and head-pose features to predict drowsiness ahead of time; a Transformer encoder to fuse face and motion sequences.
- **Generative models:** a VAE for unsupervised detection of unusual trips, and a GAN to synthesise rare harsh-driving windows.
- **In-car version:** IR camera for night driving and CAN-bus speed, steering and brake data.

Details: [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Datasets & credits

MRL Eye · NTHU-DDD · Mendeley "Driver Behavior Detection Using Smartphone" (`data.mendeley.com/datasets/9vr83n7z5j`) · Ferreira et al. driverBehaviorDataset (`github.com/jair-jr/driverBehaviorDataset`) · MediaPipe · TensorFlow.js · face-api.js · OpenStreetMap contributors.

## Safety notice

Sajag is a driver-assistance prototype built for coursework. It does not replace rest, sober driving or attention. Never interact with the phone while driving.
