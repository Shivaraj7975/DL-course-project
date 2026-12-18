# Sajag: Project Plan & Future Work

**Principle:** rules first, models next. A working rules-only app is worth more than a perfect model that is not integrated yet. Every learned model has a rules fallback, so the app never waits on training.

---

## 1. Workstreams

```mermaid
flowchart TD
    subgraph WA["A: Deep learning"]
        A1["Datasets: MRL Eye, NTHU-DDD, Ferreira"]
        A2["Python EAR/MAR/axis-fix reference + fixtures"]
        A3["MobileNetV2 eye-state + yawn (transfer learning)"]
        A4["1D-CNN driving-event classifier"]
        A5["Quantised TF.js export + golden tests"]
    end

    subgraph WB["B: Phone app + fusion"]
        B1["PWA, camera + sensors, wake lock"]
        B2["Rule detectors + 10 s calibration"]
        B3["Fusion engine + Alert Manager"]
        B4["Drive UI, I'M OK, voice, trip summary"]
        B5["Replay mode + SessionRecorder"]
    end

    subgraph WC["C: Backend + dashboard"]
        C1["FastAPI, schema, auth"]
        C2["Ingest, trips, SOS endpoints"]
        C3["Offline sync queue"]
        C4["Dashboard: drivers, trends, trips"]
        C5["Hotspots map, SOS live feed"]
    end

    A1 --> A2 --> A3 --> A4 --> A5
    B1 --> B2 --> B3 --> B4 --> B5
    C1 --> C2 --> C3 --> C4 --> C5
    A5 & B5 & C5 --> Integration["Integration, evaluation, demo"]
```

## 2. Status

| Part | Status |
| :--- | :--- |
| Rule detectors (EAR, PERCLOS, MAR, head pose, harsh events, speeding) | Done |
| Eye-state MobileNetV2 (MRL Eye) | Trained, exported, used in the app |
| Yawn MobileNetV2 (NTHU-DDD) | Trained; the app uses the MAR rule for yawns |
| Driving-event 1D-CNN (Ferreira) | Trained, exported (uint8, 45 KB), used in the app |
| Face recognition (pretrained ResNet-34 face embedding) | Used to recognise drivers who share one phone |
| Fusion, alert ladder, SOS, I'M OK | Done |
| Personal baseline, fatigue trend, context, adaptive alerts | Done, always on ([ADVANCED_INTELLIGENCE.md](ADVANCED_INTELLIGENCE.md)) |
| Replay mode and scenario library | Done |
| Backend, offline sync, dashboard | Done |

## 3. Definition of Done (per feature)
- Code merged with tests and lint passing.
- Thresholds in `config/thresholds.ts`, not inline.
- Works offline (airplane mode test) where it runs on the phone.
- The matching `docs/` file is updated if behaviour changed.

## 4. Future work

**Sequence models.** Fatigue and driving risk unfold over time, but today's models look at one frame or one 2-second window.
- **LSTM / GRU** over per-frame eye-state probabilities, EAR and head pose to predict drowsiness several seconds ahead.
- **Temporal Convolutional Network (TCN)** over IMU windows as a lighter alternative to the 1D-CNN, with a longer receptive field.
- **Attention / Transformer** encoder that fuses face and motion sequences into one risk estimate, with attention weights as an explanation.

**Generative models.**
- **VAE** trained on normal driving to flag unusual trips by reconstruction error (no labels needed).
- **GAN** (or conditional VAE) to synthesise rare harsh-braking and swerve windows, which are scarce in the Ferreira data.

**Hardware.** An IR camera for night driving, and CAN-bus speed, steering and brake data in place of phone sensors.

## 5. Risks and mitigations

| Risk | Mitigation |
| :--- | :--- |
| Low fps on a mid-range phone | 320 px input, classifier on alternate frames, rules only as a fallback |
| iOS sensor permissions / no vibration | Permission button on iOS; vibration is best-effort |
| False alarms | Raise thresholds, lengthen hold times, rely on the agreement rule |
| Weak camera in low light | "Camera limited" badge; IR camera listed as future work |
