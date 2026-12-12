<div align="center">

<h1>🌱</h1>
<img src="https://readme-typing-svg.demolab.com?font=Sora&weight=700&size=36&pause=1000&color=2D6A4F&center=true&vCenter=true&width=700&height=80&lines=Greenspace+Backend;Soil+Intelligence+Engine;Powered+by+Sage+AI" alt="Greenspace — Powered by Sage AI" />

<br/>

<img src="https://img.shields.io/badge/Model-Sage%20%7C%20EfficientNet--B0-4CAF50?style=for-the-badge&logo=pytorch&logoColor=white" />
<img src="https://img.shields.io/badge/Safety-YOLOv5x-FF6B35?style=for-the-badge&logo=pytorch&logoColor=white" />
<img src="https://img.shields.io/badge/Framework-Flask-000000?style=for-the-badge&logo=flask&logoColor=white" />
<img src="https://img.shields.io/badge/API-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" />
<img src="https://img.shields.io/badge/Database-Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" />

<br/><br/>

<img src="https://img.shields.io/badge/PyTorch-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white" />
<img src="https://img.shields.io/badge/OpenCV-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white" />
<img src="https://img.shields.io/badge/scikit--learn-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white" />
<img src="https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white" />
<img src="https://img.shields.io/badge/Weights_%26_Biases-FFBE00?style=for-the-badge&logo=weightsandbiases&logoColor=black" />

<br/><br/>

<img src="https://img.shields.io/badge/Python-3.10-3776AB?style=for-the-badge&logo=python&logoColor=white" />
<img src="https://img.shields.io/badge/Status-Active%20Development-brightgreen?style=for-the-badge" />
<img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" />

<br/><br/>

> **Greenspace** is an AI-powered mobile platform that analyses soil health from a single phone photo —
> classifying land as **Barren**, **Semi-Vegetative**, or **Suspected Fertile**, with fertility scoring,
> multi-layer soil profiling, and personalised planting recommendations.
> The core classification model is named **Sage**.

</div>

---

## 📖 Table of Contents

- [What It Does](#what-it-does)
- [How It Works](#how-it-works)
- [Tech Stack](#tech-stack)
- [Model Training](#model-training)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Setup and Running](#setup-and-running)
- [Progress Level](#progress-level)
- [Upcoming Improvements](#upcoming-improvements)

---

## 🌍 What It Does <a id="what-it-does"></a>

Greenspace gives farmers, gardeners, and agricultural researchers an instant, camera-based soil assessment tool — no lab equipment, no soil sensors, just a smartphone.

```
📸 User takes a photo of soil
        ↓
🛡️  Safety check (YOLOv5x) — blocks non-soil images
        ↓
🧠  Sage (EfficientNet-B0) classifies soil type
        ↓
🎨  HSV colour override corrects lighting-induced errors
        ↓
🌿  VARI vegetation index calculated
        ↓
🪨  Multi-layer profile analysis (depth segmentation)
        ↓
📊  Fertility score (0–100%) + planting recommendation
```

### Classification Classes

| Class | Fertility Range | Meaning |
|---|---|---|
| 🟤 **Barren** | 0 – 29% | Poor or depleted soil, not ready for planting |
| 🟡 **Semi-Vegetative** | 30 – 60% | Moderate potential, improvement recommended |
| 🟢 **Suspected Fertile** | 80 – 95% | Rich soil, suitable for most crops |

---

## ⚙️ How It Works <a id="how-it-works"></a>

### 1 — Safety Filter (YOLOv5x)

Before any analysis, **YOLOv5x** (the most accurate YOLOv5 variant) scans the image for people, screens, and phones. If detected, analysis is blocked and the user is asked to retake the photo.

### 2 — CNN Soil Classifier — Sage (EfficientNet-B0)

The core model is named **Sage** — a nod to both the plant and wisdom. Originally built on ResNet18, it has been upgraded to **EfficientNet-B0** via the `timm` library — better accuracy at the same model size, particularly for fine-grained texture classification which is exactly what separates the three soil classes.

- Transfer learning from ImageNet weights
- Custom 3-class head (barren / semi-vegetative / suspected-fertile)
- `WeightedRandomSampler` + `CrossEntropyLoss(weight=...)` to correct class imbalance
- Early stopping with patience=8

### 3 — HSV Colour Override

A post-CNN correction layer using **HSV colour space** (not RGB). Brown soil photographed in shade vs. bright sunlight has the same hue in HSV — making detection lighting-invariant. Previously, hardcoded RGB ranges were breaking under different cameras and weather.

### 4 — VARI Vegetation Index

```
VARI = (Green − Red) / (Green + Red − Blue)
```

This is the scientifically correct visible-spectrum vegetation index for RGB cameras. The previous implementation incorrectly labelled this as "NDVI" — which requires a near-infrared sensor that phones do not have.

### 5 — Multi-Layer Soil Profile

Using **Sobel gradients**, **texture variance**, and **KMeans clustering**, the system detects layer boundaries in soil profile images. Each layer receives:

- Fertility score
- Composition estimate (organic matter, clay, sand, silt %)
- Structure type (well-aggregated → massive)
- Moisture estimate
- Layer-specific recommendations

> ⚠️ Layer thickness is reported as **% of image height**, not cm. Absolute depth requires a known reference object in the frame (ruler, coin, etc.).

---

## 🛠️ Tech Stack <a id="tech-stack"></a>

| Layer | Technology |
|---|---|
| **Primary API** | Flask + Flask-SocketIO (port 8080) |
| **Sub-APIs** | FastAPI (forum, events, auth, chatbot) |
| **CNN Model** | Sage — EfficientNet-B0 via `timm` |
| **Object Detection** | YOLOv5x via `torch.hub` |
| **Computer Vision** | OpenCV, PIL/Pillow |
| **ML Training** | PyTorch, torchvision, scikit-learn |
| **Experiment Tracking** | Weights & Biases (wandb) |
| **Database** | Supabase (PostgreSQL via REST) |
| **Real-time** | Flask-SocketIO WebSocket |
| **AI Assistant** | OpenAI GPT-3.5-turbo |
| **Report Generation** | ReportLab (PDF training reports) |
| **Frontend** | React Native (TypeScript) |

---

## 🏋️ Model Training <a id="model-training"></a>

### Soil Texture Classifier (separate six-class model)

The existing `soil_classifier.pt` predicts land/fertility classes. It is not
retrained or overwritten by the independent texture workflow. The texture model
recognizes **chalky, clay, loamy, peaty, sandy, and silty** soil and is saved as
`models/soil_texture_classifier.pt`. `/analyze-surface` uses that checkpoint
when installed; until then it returns the clearly marked visual-heuristic
estimate. `/analyze-depth` remains independent.

Arrange verified, labeled photos into split folders:

```
soil_texture_dataset/
├── train/
│   ├── chalky/  clay/  loamy/  peaty/  sandy/  silty/
├── val/
│   └── (the same six class folders)
└── test/
    └── (the same six class folders)
```

Put each image in exactly one class and one split. Split by sample/site (not
random near-identical photos): photos from the same soil sample or location
should stay together in a single split. The trainer checks all six classes,
readable images, and exact duplicate images across splits. Use lab or
well-performed field texture labels where possible; appearance alone cannot
confirm a soil texture. Aim for at least 100 varied labeled images per class
for an initial experiment, and collect more across locations, moisture levels,
seasons, lighting, and cameras before relying on model quality. Keep a
representative, untouched test split for the final evaluation.

Train with the default ImageNet-pretrained ResNet18:

```bash
python ml/training/train_soil_texture.py --data-dir soil_texture_dataset
```

The script selects the best checkpoint by validation macro-F1, evaluates it
once on the held-out test split, and writes a per-class report and confusion
matrix beside the checkpoint. To train without downloading pretrained weights,
pass `--no-pretrained`. Restart the backend after installing a trained
checkpoint so it is loaded by the surface endpoint.

### Dataset

```
land classification v2/
├── barren/             ~271 images
├── semi-vegetative/    ~165 images
└── suspected-fertile/  ~160 images
```

> ⚠️ Class imbalance exists. Handled via `WeightedRandomSampler` and weighted loss.

### Training Pipeline

```bash
# 1. Merge field-collected verified samples into dataset
python ml/training/prepare_training_data.py

# 2. Train Sage (live charts at wandb.ai)
python ml/training/train.py
```

### Hyperparameters

| Parameter | Value |
|---|---|
| Architecture | EfficientNet-B0 (Sage) |
| Pretrained | ImageNet (via timm) |
| Epochs (max) | 50 |
| Early stopping patience | 8 |
| Batch size | 32 |
| Learning rate | 1e-4 |
| Optimizer | Adam |
| LR Scheduler | ReduceLROnPlateau (factor=0.5, patience=3) |
| Image size | 224 × 224 |
| Augmentation | Flip, Rotation ±15°, ColorJitter, Brightness |

### Training Outputs

- `models/soil_classifier.pt` — Sage production weights
- `ml/training/training_plot.png` — loss/accuracy curves
- `ml/training/training_report_<timestamp>.pdf` — full PDF report
- Live dashboard at [wandb.ai](https://wandb.ai) during training

---

## 🌐 API Endpoints <a id="api-endpoints"></a>

### Flask (port 8080)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/analyze` | Full soil analysis pipeline |
| `POST` | `/analyze-surface` | Independent visual estimate of soil texture plus crop guidance for the six texture classes |
| `POST` | `/analyze-depth` | Independent soil-layer and relative-depth analysis |
| `POST` | `/analyze-multi-layer` | Dedicated layer-by-layer analysis |
| `POST` | `/analyze-frame` | Real-time base64 frame analysis |
| `POST` | `/validate-accuracy` | Multi-run consistency validation |
| `GET` | `/visualizations/list` | List saved overlay images |
| `GET` | `/visualizations/<file>` | Serve visualization image |
| `GET` | `/api/ping` | Health check |

### FastAPI (separate processes)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/chatbot` | GPT-3.5 assistant |
| `POST` | `/forum/post` | Create forum post |
| `POST` | `/forum/comment` | Add forum comment |
| `POST` | `/event/create` | Create event |
| `POST/PUT` | `/api/reset-password` | Password reset |

### WebSocket Events

| Event | Direction | Description |
|---|---|---|
| `live_preview_frame` | Client → Server | Send base64 frame |
| `live_preview_result` | Server → Client | Return detections |

---

## 📁 Project Structure <a id="project-structure"></a>

```
backend/
├── app.py                            ← Main Flask app (entry point)
├── soil_helpers.py                   ← Enhanced colour/texture analysis
├── multi_layer_soil_analysis.py      ← Layer detection & profiling
├── color_based_classification_fix.py ← HSV-based CNN correction layer
├── data_collection.py                ← Auto-logs scans for retraining
├── data_manager.py                   ← CLI training data manager
├── chatbot_api.py                    ← GPT-3.5 FastAPI app
├── reset_password_api.py             ← Password reset FastAPI app
├── add_feedback.py                   ← CLI to verify collected samples
├── pyproject.toml                    ← Runtime and development dependencies
├── uv.lock                           ← Resolved dependency lockfile
├── requirements.txt
├── README.md
│
├── api/routes/
│   ├── forum_api.py
│   └── event_api.py
│
├── ml/training/
│   ├── train.py                      ← Sage training script
│   ├── train_soil_texture.py         ← Independent six-class texture training
│   └── prepare_training_data.py      ← Merge field samples into dataset
│
├── models/                           ← .pt weights (gitignored)
│   ├── soil_classifier.pt            ← Sage weights
│   └── yolov5x.pt
│
├── scripts/                          ← Debug & utility tools
├── tests/                            ← test_*.py files only
├── visualizations/                   ← Runtime overlay images (gitignored)
└── soil_training_data/               ← Field data collection (gitignored)
```

---

## 🚀 Setup and Running <a id="setup-and-running"></a>

### Prerequisites

```bash
Python 3.10–3.12
py -3.10 -m pip install uv
py -3.10 -m uv sync --locked
```

`pyproject.toml` defines the backend dependencies and `uv.lock` pins the
resolved versions. `uv sync --locked` installs the locked runtime and dev
dependencies and fails rather than silently updating an out-of-date lockfile.
`requirements.txt` is retained as a compatibility list for pip-based installs;
use `uv.lock` for reproducible environments.

### Environment Variables

Create a `.env` file at the project root:

```env
BACKEND_URL=http://0.0.0.0:8080
FLASK_SECRET_KEY=your-secret-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
OPENAI_API_KEY=your-openai-key
WANDB_API_KEY=your-wandb-key
```

### Run the Backend

```bash
py -3.10 -m uv run --locked python app.py
```

Open `http://127.0.0.1:8080/docs/` for Swagger UI, or `http://127.0.0.1:8080/openapi.json` for the OpenAPI document. Swagger UI can test the documented HTTP endpoints; the `live_preview_frame` Socket.IO event requires a Socket.IO client.

Use `POST /analyze` in Swagger UI to get soil-analysis results and supported YOLO detections together in the response (`detections`, `detection_count`, and `detection_status`). The pretrained YOLO model only recognizes its trained classes; it may not identify stones or rocks unless the model has been trained to detect them. `POST /detect` runs the same object detector without soil classification.

Use `/analyze-surface` and `/analyze-depth` to run surface texture and profile-depth analysis separately. Surface labels are visual heuristic estimates, not laboratory-confirmed classifications; confirm texture with a field or laboratory test. Depth is relative to image height, not an absolute measurement, unless the photo includes a known scale reference.

`/analyze-surface` returns `planting_guidance` alongside `soil_classification`: `generally_suitable`, `suitable_with_condition`, `more_difficult`, and `notes`. The crop lists follow the supplied guidance and are not guarantees; climate, cultivar, pH, drainage, irrigation, and local growing conditions can change suitability. Unknown soil classifications return empty crop lists and a prompt to confirm the soil type.

Open `http://127.0.0.1:8080/socket-test` to check the live Socket.IO connection. The page connects and sends `socket_ping`; a successful `socket_pong` response confirms the connection and event handler are working.

### Run the Chatbot API (separate process)

```bash
uvicorn chatbot_api:app --port 8001 --reload
```

### Retrain Sage

```bash
# Step 1 — merge any verified field samples
python ml/training/prepare_training_data.py

# Step 2 — train (live charts stream to wandb.ai)
python ml/training/train.py
```

---

## 📊 Progress Level <a id="progress-level"></a>

```
Overall System          ████████████████░░░░  80%
Sage CNN Accuracy       ████████████░░░░░░░░  60%  ← needs more data
YOLO Safety Filter      ████████████████████  100%
HSV Colour Override     ████████████████████  100%
Multi-layer Analysis    ████████████████░░░░  80%
Data Collection Loop    ████████████░░░░░░░░  60%  ← pipeline wired, needs volume
Forum / Events API      ████████████████████  100%
Chatbot                 ████████████████████  100%
WebSocket Live Preview  ████████████████░░░░  80%
Frontend Integration    ████████████████░░░░  80%
```

> **Sage's accuracy is the primary bottleneck.** Currently ~429 training images across 3 classes with imbalance. Target is 500+ per class (1,500 total) for production-quality accuracy.

---

## 🔮 Upcoming Improvements <a id="upcoming-improvements"></a>

### 🧠 Sage Model Quality

- [ ] Collect **500+ images per class** (currently ~160–271)
- [ ] Retrain with **Albumentations** augmentation (rain simulation, blur, hue shift)
- [ ] Wire `soil_training_data/samples.csv` verified corrections back into training automatically
- [ ] Experiment with **EfficientNet-B2** for higher accuracy once dataset grows

### 🎨 Colour Analysis

- [ ] Replace remaining hard-coded fallbacks with HSV-trained thresholds
- [ ] Add support for **NIR cameras** (when available) for true NDVI

### 🪨 Depth Analysis

- [ ] Add optional **reference object detection** (ruler, coin) for calibrated cm measurements
- [ ] Improve layer boundary confidence scoring

### 🔁 Feedback Loop

- [ ] Add in-app label verification UI so users can confirm/correct scan results
- [ ] Auto-trigger retraining when verified sample count crosses threshold

### 🏗️ Infrastructure

- [ ] Containerise with **Docker**
- [ ] CI/CD pipeline with **GitHub Actions** (auto-test on push)
- [ ] Move Sage weights to **AWS S3 / Hugging Face Hub**
- [ ] Rate limiting on `/analyze` endpoint

---

<div align="center">

**Built with 💚 for sustainable agriculture**

<img src="https://img.shields.io/badge/Made%20with-Python%203.10-3776AB?style=flat-square&logo=python&logoColor=white" />
<img src="https://img.shields.io/badge/Tracked%20with-Weights_%26_Biases-FFBE00?style=flat-square&logo=weightsandbiases&logoColor=black" />
<img src="https://img.shields.io/badge/Deployed%20on-Flask-000000?style=flat-square&logo=flask&logoColor=white" />

<br/><br/>

<img src="https://img.shields.io/badge/%F0%9F%87%BF%F0%9F%87%BC%20Made%20in%20Zimbabwe%20by-Witness%20Musonza-006400?style=for-the-badge" />

<br/>

<img src="https://img.shields.io/badge/Professional%20Pseudonym-Sage-2D6A4F?style=flat-square" />
<img src="https://img.shields.io/badge/%C2%A9%202025-Witness%20Musonza%20%E2%80%93%20All%20Rights%20Reserved-black?style=flat-square" />

<br/><br/>

*© 2025 Witness Musonza · Professional pseudonym: **Sage** · All rights reserved.*

</div>
