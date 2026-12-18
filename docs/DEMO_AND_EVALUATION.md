# Sajag: Replay Mode, Demo Walkthrough & Evaluation Plan

## 1. Safety Rules for Testing (read first)

- **Nobody tests drowsiness or distraction while driving.** Face scenarios are acted out **parked** or on **recorded video**.
- Driving-behaviour sessions are recorded **as a passenger**, with a sober, rested driver who drives normally. The passenger holds or mounts the phone; the driver never touches it.
- Harsh-braking and swerve samples come from public datasets and from normal driving events that happen naturally. **Never stage dangerous manoeuvres on public roads.** If staged events are needed, use an empty private lot at walking speed, or simulate by moving the mounted phone by hand while parked (marked `simulated` in `meta.json`).
- Everyone filmed gives written consent. Recordings stay on team devices and in the git-ignored `replays/private/` folder.

---

## 2. Replay / Test Mode

Replay mode runs the exact same pipeline as live mode on a recorded session (see `ARCHITECTURE.md §2` and the format in `SPECIFICATION.md §7`).

### Recording a session
1. In Settings, turn on **Record this session (stays on this phone)**.
2. Mount the phone, calibrate, and run the scenario.
3. Stop: the app saves `face.webm`, `sensors.jsonl` and `meta.json`; export via the share sheet to a laptop.

### Combining sources
A replay session can pair a **face video** with a **different sensor log**. This is how we safely build the "drowsy + swerving" emergency: a parked long-blink video combined with a passenger-recorded (or dataset-derived) swerve log, aligned by a time offset in `meta.json`.

```json
{
  "session": "combo_drowsy_swerve",
  "face": "parked_longblink_01/face.webm",
  "sensors": "dataset_ferreira_trip3_swerve.jsonl",
  "sensor_offset_ms": 31000,
  "labels": [
    {"type": "long_blink", "start": 31200, "end": 33000},
    {"type": "swerve", "start": 32400, "end": 34100}
  ],
  "simulated": true,
  "consent": true
}
```

### Replay screen
- Video and live risk gauge side by side, with F, D and R plotted on a timeline.
- Event markers: predicted (solid) vs labelled ground truth (outline).
- Speed controls: 1×, 2×, 4×; jump to next event.
- Same audio and alert ladder as live mode, so the demo sounds real.

---

## 3. Scenario Library (`replays/`)

| ID | Scenario | How recorded | Expected result |
| :--- | :--- | :--- | :--- |
| **S1** | Normal alert driving, 10 min | Passenger, day | No L2+, ≤ 1 L1 |
| **S2** | Long blinks (1–1.9 s), repeated | Parked, acted | `long_blink` events, L1, then L3 after three L1 in 10 min |
| **S3** | Microsleep (eyes closed 2.5 s) at simulated 50 km/h | Parked video + moving sensor log | L2 within 2.3 s via safety override |
| **S4** | Yawning, 3 times in 4 min | Parked, acted | `yawn` × 3, F rises, L1 |
| **S5** | Looking down at phone 4.5 s at 45 km/h | Parked video + moving sensor log | `look_away`, L2 via override |
| **S6** | Harsh brake + rapid acceleration | Dataset trip / passenger | Events logged, D rises, L1 only (driver is alert) |
| **S7** | **Drowsy + swerving (the emergency)** | Combined replay | R ≥ 85, L2 alarm, no I'm OK → L4 SOS countdown → SOS on dashboard |
| **S8** | Speeding over OSM limit | Passenger on a tagged road / synthetic GPS log | `speeding` after 5 s, voice prompt |
| **S9** | Night, low light | Parked at night, cabin dark | "Camera limited" badge; no false microsleeps from failed tracking |
| **S10** | Glasses / sunglasses | Parked, acted | Document behaviour honestly |
| **S11** | Pothole / speed breaker | Passenger | No `harsh_brake` with CNN loaded |

---

## 4. Evaluation Plan (replaces an ablation)

The key question is: **does fusion actually work better than one signal, and is it reliable enough to trust?** We answer with four measured tables. All cells are filled with real numbers from `scripts/` runs; nothing is filled in by hand.

### E1 · Model accuracy (offline, held-out data)
| Model | Data / split | Metric | Rules-only baseline | Model |
| :--- | :--- | :--- | :---: | :---: |
| Eye state | MRL Eye, by subject | Accuracy | EAR threshold on landmarks | MobileNetV2 |
| Yawn | NTHU-DDD (or fallback), by subject | F1 | MAR threshold | MobileNetV2 |
| Driving events | Ferreira, leave-one-trip-out | Macro-F1 | g-force rules | 1D-CNN (+ rules) |

### E2 · Event detection on labelled replays (`scripts/evaluate_replay.py`)
An event counts as detected if a predicted event of the same type overlaps the labelled interval. Report precision, recall and mean detection delay per event type.

### E3 · Fusion vs single signal (the core claim)
Run every replay session through three configurations:

| Configuration | False L2+ alarms per hour (S1, S6, S11) | Emergencies caught (S3, S5, S7) | Mean time to L2 on S7 |
| :--- | :---: | :---: | :---: |
| Camera only (L2 on F ≥ 60) | | | |
| Motion only (L2 on D ≥ 60) | | | |
| **Sajag fusion (agreement + overrides)** | | | |

What we expect to show, and must confirm with data: fusion cuts false alarms on normal and harsh-but-alert driving, while the safety overrides keep microsleeps and long look-aways caught.

### E4 · On-device performance (mid-range Android phone, model named in report)
| Metric | Target | Measured |
| :--- | :--- | :--- |
| Face pipeline fps | ≥ 15 | |
| Eye closure → L2 alarm | ≤ 2.3 s | |
| Model bundle size | ≤ 10 MB total | |
| Battery per hour | ≤ 15% | |
| Works in airplane mode | Yes | |
| Bytes synced per hour of driving | < 50 KB, no media | |

The last row doubles as the **privacy proof**: show the network log during the demo.

### E5 · Advanced intelligence (beta, not yet run)
Run each flag off/on over the same replays (ablation, spec §11 Phase 5) with a driver-level held-out split:
- Fatigue trend: warning lead time before a labelled severe fatigue event, and trend warnings per driving hour on normal replays. The replay `report.json` now carries a `trend` array of status changes with session times.
- Personal baseline: false alerts per hour and event recall vs generic thresholds (it does not change alerts today, so this measures insights only).
- Context: confirm identical R with context on vs off (automated in `intelligence/__tests__`) and context availability per trip.
- Adaptive delivery: repeat-alert rate and acknowledgement latency from `alert_history`.
Report "not measured" until done; do not quote targets as results.

---

## 5. Live Demo Walkthrough (about 3 minutes)

1. **Setup:** mount the phone and tap Start. The 10-second calibration runs with a voice prompt.
2. **Fatigue:** do a long blink in front of the camera. The gauge rises and the soft warning plays.
3. **Fusion:** switch to Replay and load S7 (drowsy + swerving). F rises on the long blink, D spikes on the swerve and R jumps above 85. The full-screen alarm and vibration follow; if nobody presses I'M OK, the 10-second SOS countdown starts and the dashboard shows the SOS card with the reasons "microsleep + swerve".
4. **Results:** show the trip summary (safety score, top reasons, one tip), the dashboard (driver list, 30-day trend, harsh-braking hotspots) and the E3 table (fusion vs camera-only vs motion-only).
5. **Privacy:** show the network log: only scores leave the phone, never video.

**Backup:** if the live camera struggles under bright lights, go straight to replay. Keep a recorded demo video offline as a last resort.
