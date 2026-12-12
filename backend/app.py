from PIL import Image, ExifTags, ImageOps
import warnings
warnings.simplefilter('ignore', Image.DecompressionBombWarning)

import sys
import os
from dotenv import load_dotenv
load_dotenv()
import cv2
import numpy as np
from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
from flask_swagger_ui import get_swaggerui_blueprint
from werkzeug.utils import secure_filename
import os
import cv2
import numpy as np
import json
import base64
from io import BytesIO
from datetime import datetime
import torch
import torchvision.transforms as transforms
from PIL import Image
import torch.nn.functional as F
import random
import string
import time
import threading
from collections import deque
from statistics import mean, median
import math
import uuid
from flask_socketio import SocketIO, emit
import logging
import sys
import traceback
import pandas as pd
import seaborn as sns
import matplotlib.pyplot as plt
import io
import base64
from datetime import datetime
from werkzeug.utils import secure_filename

try:
    import torch
    TORCH_AVAILABLE = True
    print(f"PyTorch version: {torch.__version__}")
except ImportError as e:
    print(f"Warning: PyTorch not available: {e}")
    TORCH_AVAILABLE = False
    torch = None
from PIL import Image
import pandas as pd
from soil_helpers import soil_texture_score, classify_soil_color_and_structure, enhanced_color_analysis, advanced_texture_analysis, enhanced_soil_classification, classify_visual_soil_texture, get_soil_crop_guidance, multi_layer_soil_analysis, get_comprehensive_fertility_assessment
from fastapi import FastAPI
from api.routes import forum_api, event_api



# --- YOLOv5 Model Loading (Robust: Local First, Fallback to torch.hub) ---
print("\n=== YOLOv5 Model Loading (Robust) ===")
print(f"Python version: {sys.version}")
if TORCH_AVAILABLE:
    print(f"PyTorch version: {torch.__version__}")
else:
    print("PyTorch not available - YOLOv5 and CNN models will be disabled")
if TORCH_AVAILABLE:
    print(f"CUDA available: {torch.cuda.is_available()}")
    print(f"torchvision version: {torch.version.__version__ if hasattr(torch, 'version') else 'N/A'}")
else:
    print("Skipping CUDA and torchvision checks - PyTorch not available")

YOLO_VERSIONS = [
    'yolov5x',  # XLarge (most accurate) - best for person detection
    'yolov5l',  # Large
    'yolov5m',  # Medium
    'yolov5s',  # Small
    'yolov5n',  # Nano (smallest, last resort)
]

yolo_model = None
last_error = None

for model_name in YOLO_VERSIONS:
    try:
        print(f"\n{'='*50}")
        print(f"Attempting to load {model_name}...")
        print(f"{'='*50}")
        if torch.cuda.is_available():
            torch.cuda.empty_cache()

        model_path = os.path.join(os.path.dirname(__file__), 'models', f'{model_name}.pt')

        if os.path.exists(model_path):
            print(f"[1/3] Loading from local weights: {model_path}")
            yolo_model = torch.hub.load(
                'ultralytics/yolov5',
                'custom',
                path=model_path,
                force_reload=False,
                verbose=False,
                trust_repo=True
            )
        else:
            print(f"[1/3] Local weights not found, downloading {model_name} via torch.hub...")
            yolo_model = torch.hub.load(
                'ultralytics/yolov5',
                model_name,
                pretrained=True,
                force_reload=False,
                verbose=False,
                trust_repo=True
            )

        print(f"[2/3] Setting {model_name} to evaluation mode...")
        yolo_model.eval()
        print("[3/3] Running test inference...")
        with torch.no_grad():
            test_img = torch.zeros(1, 3, 320, 320)
            test_results = yolo_model(test_img)
        if hasattr(test_results, 'pandas'):
            detections = test_results.pandas().xyxy[0]
            print(f"Test inference complete — {len(detections)} detections on blank image.")
        print(f"✅ {model_name} loaded successfully.")
        break

    except Exception as e:
        last_error = e
        print(f"\n❌ Failed to load {model_name}: {type(e).__name__}: {str(e)}")
        print("Trying next model version..." if model_name != YOLO_VERSIONS[-1] else "")
        yolo_model = None
        import time
        time.sleep(1)

if yolo_model is None:
    print("\n\n❌ Failed to load any YOLOv5 model!")
    if last_error is not None:
        print(f"Last error type: {type(last_error).__name__}")
        print(f"Last error message: {str(last_error)}")
        print("\nStack trace of last error:")
        import traceback
        traceback.print_exc()
    
    print("\n⚠️  YOLOv5 model set to None. Person detection will be skipped.")
    print("\nTroubleshooting steps:")
    print("1. Check your internet connection")
    print("2. Verify PyTorch and torchvision are compatible with your Python version")
    print("3. Try updating dependencies: pip install --upgrade torch torchvision")
    print("4. Check for disk space in the model directory")
    print("5. Try with a different YOLOv5 version or source")
    print("6. Check if there are any permission issues with the cache directory")

CNN_SOIL_MODEL_PATH = os.path.join(os.path.dirname(__file__), 'models', 'soil_classifier.pt')
SOIL_TEXTURE_MODEL_PATH = os.path.join(os.path.dirname(__file__), 'models', 'soil_texture_classifier.pt')
cnn_soil_model = None
cnn_soil_class_names = None
cnn_soil_transform = None
soil_texture_model = None
soil_texture_class_names = None
soil_texture_transform = None

import torch.nn as nn
from torchvision import models, transforms

def load_cnn_model(model_path):
    try:
        checkpoint = torch.load(model_path, map_location='cpu')
        class_names = checkpoint['class_names']
        model = models.resnet18(pretrained=False)
        model.fc = nn.Linear(model.fc.in_features, len(class_names))
        model.load_state_dict(checkpoint['model_state_dict'])
        model.eval()
        transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
        ])
        return model, class_names, transform
    except Exception as e:
        print(f"Error loading CNN model: {e}")
        return None, None, None

if os.path.exists(CNN_SOIL_MODEL_PATH):
    cnn_soil_model, cnn_soil_class_names, cnn_soil_transform = load_cnn_model(CNN_SOIL_MODEL_PATH)
    if cnn_soil_model is not None:
        print(f"Loaded CNN model from {CNN_SOIL_MODEL_PATH} with classes: {cnn_soil_class_names}")
    else:
        print(f"Failed to load CNN model from {CNN_SOIL_MODEL_PATH}")
else:
    print(f"CNN model file not found at {CNN_SOIL_MODEL_PATH}")

if os.path.exists(SOIL_TEXTURE_MODEL_PATH):
    loaded_texture_model, loaded_texture_classes, loaded_texture_transform = load_cnn_model(SOIL_TEXTURE_MODEL_PATH)
    required_texture_classes = {'chalky', 'clay', 'loamy', 'peaty', 'sandy', 'silty'}
    if loaded_texture_model is not None and set(loaded_texture_classes) == required_texture_classes:
        soil_texture_model = loaded_texture_model
        soil_texture_class_names = loaded_texture_classes
        soil_texture_transform = loaded_texture_transform
        print(f"Loaded soil texture CNN from {SOIL_TEXTURE_MODEL_PATH}: {soil_texture_class_names}")
    else:
        print(
            f"Soil texture checkpoint must contain exactly {sorted(required_texture_classes)}; "
            "using visual heuristic until a valid checkpoint is installed."
        )
else:
    print(f"Soil texture CNN not found at {SOIL_TEXTURE_MODEL_PATH}; visual heuristic will be used.")

app = Flask(__name__)
IMAGE_ANALYSIS_IP = os.environ.get('BACKEND_URL')
print(f"[CONFIG] Image analysis IP loaded from .env: {IMAGE_ANALYSIS_IP}")
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "dev-secret")
CORS(app)

from flask_socketio import SocketIO, emit
import os

BACKEND_URL_ENV = os.environ.get("BACKEND_URL", "http://0.0.0.0:8080")
BACKEND_IP = BACKEND_URL_ENV.replace("http://", "").replace("https://", "").split(":")[0]
print(f"[CONFIG] SocketIO will bind to: {BACKEND_IP}")

socketio = SocketIO(app, cors_allowed_origins="*", host=BACKEND_IP)

swaggerui_blueprint = get_swaggerui_blueprint(
    "/docs",
    "/openapi.json",
    config={"app_name": "Greenspace Backend API"},
)
app.register_blueprint(swaggerui_blueprint, url_prefix="/docs")

@socketio.on('live_preview_frame')
def handle_live_preview_frame(data):
    import base64
    import io
    try:
        if not isinstance(data, dict) or not data.get('image'):
            raise ValueError("Missing base64 image in 'image' field")

        image_data = data['image']
        if 'base64,' in image_data:
            image_data = image_data.split('base64,', 1)[1]
        img_bytes = base64.b64decode(image_data, validate=True)
        img = Image.open(io.BytesIO(img_bytes)).convert('RGB')
        np_img = np.array(img)
    except Exception as e:
        error = {'error': f'Invalid frame image: {str(e)}'}
        emit('live_preview_error', error)
        return error

    detection = {
        'objects': [],
        'soil': None,
        'detection_status': 'unavailable' if yolo_model is None else 'ok',
        'soil_status': 'unavailable' if cnn_soil_model is None else 'ok',
    }

    if yolo_model is not None:
        try:
            with torch.no_grad():
                results = yolo_model(np_img)
            if results is not None and hasattr(results, 'pandas'):
                detection['objects'] = results.pandas().xyxy[0].to_dict(orient='records')
        except Exception as e:
            app.logger.exception("Live-preview YOLO inference failed")
            detection['detection_status'] = 'error'
            detection['detection_error'] = str(e)

    if cnn_soil_model is not None:
        try:
            img_resized = cnn_soil_transform(img).unsqueeze(0)
            with torch.no_grad():
                output = cnn_soil_model(img_resized)
                pred = output.argmax(dim=1).item()
            detection['soil'] = cnn_soil_class_names[pred]
        except Exception as e:
            app.logger.exception("Live-preview soil classification failed")
            detection['soil_status'] = 'error'
            detection['soil_error'] = str(e)

    emit('live_preview_result', detection)
    return detection

@socketio.on('socket_ping')
def handle_socket_ping(data=None):
    response = {
        'status': 'ok',
        'message': 'Socket.IO connection is working',
        'client_timestamp': data.get('timestamp') if isinstance(data, dict) else None,
        'server_timestamp': time.time(),
    }
    emit('socket_pong', response)
    return response

# --- Session Security: Secure Cookies and Timeout ---
app.config['SESSION_COOKIE_SECURE'] = True  # Only send cookies over HTTPS
app.config['SESSION_COOKIE_HTTPONLY'] = True  # Prevent JavaScript access to cookies
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'  # Mitigate CSRF
from datetime import timedelta
app.permanent_session_lifetime = timedelta(minutes=30)  # Auto-logout after 30 minutes of inactivity

# Remove FastAPI router registration from Flask app
# app.include_router(forum_api.router, prefix="/forum", tags=["forum"])
# app.include_router(event_api.router, prefix="/events", tags=["events"])

CSV_FILE = 'land_classification_results.csv'
MAX_UPLOAD_BYTES = 25 * 1024 * 1024

def load_image_with_orientation(file_stream):
    img = Image.open(file_stream).convert('RGB')
    try:
        orientation = None
        for key, value in ExifTags.TAGS.items():
            if value == 'Orientation':
                orientation = key
                break
        exif = None
        # Use getexif() if available (Pillow >=6.0.0)
        if hasattr(img, 'getexif'):
            exif = img.getexif()
        if exif is not None and orientation is not None:
            orientation_value = exif.get(orientation, None)
            if orientation_value == 3:
                img = img.rotate(180, expand=True)
            elif orientation_value == 6:
                img = img.rotate(270, expand=True)
            elif orientation_value == 8:
                img = img.rotate(90, expand=True)
    except Exception as e:
        print(f"EXIF orientation handling failed: {e}")
    # Resize to 640x640 for YOLOv5
    img = img.resize((640, 640))
    return img

def load_analysis_upload():
    """Load a bounded multipart image upload for standalone analysis endpoints."""
    file = request.files.get('file')
    if file is None or not file.filename:
        return None, (jsonify({'error': 'No image supplied in the "file" field.'}), 400)

    image_bytes = file.stream.read(MAX_UPLOAD_BYTES + 1)
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        return None, (jsonify({'error': 'File too large. Max 25MB allowed.'}), 413)

    try:
        with Image.open(BytesIO(image_bytes)) as source_image:
            image = ImageOps.exif_transpose(source_image).convert('RGB')
            image.thumbnail((640, 640))
    except (OSError, ValueError) as error:
        return None, (jsonify({'error': f'Invalid or unreadable image: {error}'}), 400)

    return np.asarray(image), None

def enhance_image_clahe(np_img):
    # Convert to LAB color space for better lightness enhancement
    lab = cv2.cvtColor(np_img, cv2.COLOR_RGB2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
    cl = clahe.apply(l)
    limg = cv2.merge((cl,a,b))
    enhanced_img = cv2.cvtColor(limg, cv2.COLOR_LAB2RGB)
    return enhanced_img

@app.route('/analyze', methods=['POST'])
def analyze():
    print(f"[DEBUG] Received request to /analyze endpoint", flush=True)
    print(f"[DEBUG] Request method: {request.method}", flush=True)
    print(f"[DEBUG] Request headers: {dict(request.headers)}", flush=True)
    print(f"[DEBUG] Request files: {dict(request.files)}", flush=True)
    print(f"[DEBUG] Request form: {dict(request.form)}", flush=True)
    # --- File size and type validation ---
    file = request.files['file']
    # Limit file size (e.g., 25MB)
    max_size = 25 * 1024 * 1024  # 25 MB
    if 'content-length' in request.headers:
        try:
            content_length = int(request.headers['content-length'])
            if content_length > max_size:
                return jsonify({'error': 'File too large. Max 25MB allowed.'}), 413
        except Exception:
            pass
    # Check file type using PIL
    try:
        # Use PIL directly now that pi_heif is installed
        file.stream.seek(0)
        
        # Save to temp file first to avoid stream issues
        import tempfile
        with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as temp_file:
            file.stream.seek(0)
            temp_file.write(file.stream.read())
            temp_file_path = temp_file.name
        
        # Load with PIL and ensure file is closed
        img = Image.open(temp_file_path)
        img.load()  # Force loading the image data
        img = img.copy()  # Create a copy to detach from file
        print(f"[DEBUG] Successfully loaded image with PIL: {img.format}, size: {img.size}", flush=True)
        
        # Clean up temp file - ensure PIL has released the file
        img.close() if hasattr(img, 'close') else None
        try:
            os.unlink(temp_file_path)
        except:
            pass  # Ignore cleanup errors
        
    except Exception as e:
        print(f"[DEBUG] Image loading failed: {e}", flush=True)
        if not allowed_file(file.filename):
            return jsonify({'error': 'Invalid image file type.'}), 400
        return jsonify({'error': f'Cannot process image file: {str(e)}'}), 400

    # Always define CNN variables at the start to avoid UnboundLocalError
    cnn_soil_pred_label = None
    cnn_soil_pred_prob = None
    cnn_confident = False
    img = load_image_with_orientation(file.stream)
    img_np = np.array(img)

    # Check if visualization and segmentation overlay are requested
    visualize = request.form.get('visualize', 'false').lower() == 'true'
    segmentation_overlay = request.form.get('segmentation_overlay', 'false').lower() == 'true'
    segmentation_overlay_url = None  # Always define before use
    soil_type = None  # Always define before use

    # Try to infer the true label from the file path if available (for batch analysis)
    true_label = None
    if hasattr(file, 'filename') and file.filename:
        parts = os.path.normpath(file.filename).split(os.sep)
        if len(parts) > 1:
            true_label = parts[-2].lower()
    if not true_label:
        true_label = request.form.get('category', None)
    print(f"[DEBUG] Received true_label: {true_label}", flush=True)
    filename = os.path.basename(file.filename or "") if hasattr(file, 'filename') else None

    # --- NEW: Check CSV for previous result by filename ---
    # (DISABLED: Always re-analyze image, ignore CSV cache)
    # if filename and os.path.exists(CSV_FILE):
    #     df = pd.read_csv(CSV_FILE)
    #     match = df[df['filename'] == filename]
    #     if not match.empty:
    #         prev = match.iloc[-1]
    #         print(f"[DEBUG] Returning cached result for {filename}", flush=True)
    #         return jsonify({
    #             'true_label': prev.get('true_label'),
    #             'vegetation': prev.get('vegetation'),
    #             'green': prev.get('green'),
    #             'fertility': prev.get('fertility'),
    #             'recommendation': prev.get('recommendation'),
    #             'reason': prev.get('reason'),
    #             'ndvi': prev.get('ndvi'),
    #             'warnings': prev.get('warnings', '').split('; ') if isinstance(prev.get('warnings'), str) else []
    #         })
    # --- END NEW ---

    warning_msgs = []
    min_width, min_height = 128, 128
    object_detections = []
    detection_status = 'unavailable' if yolo_model is None else 'pending'
    if img_np.shape[0] < min_height or img_np.shape[1] < min_width:
        warning_msgs.append(f"Image resolution is low: {img_np.shape[1]}x{img_np.shape[0]}. Results may be inaccurate.")

    # --- YOLOv5 person detection with CLAHE enhancement and debug info ---
    detected_critical = []  # <-- define outside try so it's always available
    try:
        print("[DEBUG] Starting YOLOv5 person detection...")
        # Enhance image for better detection in dark/occluded cases
        enhanced_img_np = enhance_image_clahe(img_np)
        print("[DEBUG] Image enhanced with CLAHE")
        
        # YOLO expects RGB numpy array
        print("[DEBUG] Running YOLOv5 inference...")
        results = yolo_model(enhanced_img_np, size=640)  # Explicitly set image size
        detections = results.pandas().xyxy[0]
        
        # Print all detections for debugging
        print(f"[DEBUG] All detections (first 5):")
        print(detections.head())
        
        # Adjust confidence threshold and get all object detections
        confidence_threshold = 0.15  # Lowered threshold for more sensitivity
        detected_objects = detections[detections['confidence'] >= confidence_threshold]
        detected_names = detected_objects['name'].tolist()
        detected_count = len(detected_objects)
        object_detections = [
            {
                'class': str(det['name']),
                'confidence': float(det['confidence']),
                'bbox': {
                    'xmin': float(det['xmin']),
                    'ymin': float(det['ymin']),
                    'xmax': float(det['xmax']),
                    'ymax': float(det['ymax']),
                },
            }
            for _, det in detected_objects.iterrows()
        ]
        detection_status = 'ok'
        print(f"[DEBUG] Found {detected_count} object(s) with confidence >= {confidence_threshold}")
        print(f"[DEBUG] YOLO detected: {detected_names}", flush=True)
        # --- NEW: Visualization ---
        vis_url = None
        vis_dir = os.path.join(os.path.dirname(__file__), 'visualizations')
        os.makedirs(vis_dir, exist_ok=True)
        if visualize:
            import cv2
            vis_img = enhanced_img_np.copy()
            for idx, det in detections.iterrows():
                x1, y1, x2, y2 = int(det['xmin']), int(det['ymin']), int(det['xmax']), int(det['ymax'])
                label = f"{det['name']} {det['confidence']:.2f}"
                color = (0, 255, 0) if det['name'] == 'person' else (255, 0, 0)
                cv2.rectangle(vis_img, (x1, y1), (x2, y2), color, 2)
                cv2.putText(vis_img, label, (x1, y1 - 10), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 2)
            # Save image with bounding boxes
            out_filename = f"detected_{file.filename or 'output.jpg'}"
            out_path = os.path.join(vis_dir, out_filename)
            cv2.imwrite(out_path, cv2.cvtColor(vis_img, cv2.COLOR_RGB2BGR))
            print(f"[DEBUG] Saved visualization to {out_path}", flush=True)
            vis_url = f"/visualizations/{out_filename}"
        # --- END Visualization ---
        # Only block analysis for objects that genuinely mean the image is not a soil scan.
        # Kept tight on purpose — appliances, furniture, bottles etc. can legitimately
        # appear in the background of outdoor soil photos and should NOT block analysis.
        critical_keywords = {
            # People
            'person', 'human', 'man', 'woman', 'boy', 'girl', 'child', 'face',
            # Screens / computers — indicate the camera is pointed at a device not soil
            'laptop', 'computer', 'monitor', 'screen', 'tv', 'tablet', 'notebook',
            # Phones — most likely the user is photographing their own screen
            'phone', 'cell phone', 'cellphone',
        }
        # Everything else (bottles, tools, animals, vehicles, etc.) is ignored —
        # these objects can appear near a legitimate outdoor soil scan.
        detected_critical = []
        for idx, det in detected_objects.iterrows():
            name_raw = det['name']
            name = str(name_raw).strip().lower().replace('_', ' ').replace('-', ' ')
            if any(k in name for k in critical_keywords):
                detected_critical.append(name)
        if detected_critical:
            object_list = ', '.join(set(detected_critical))
            warning_msgs.append(f"Detected critical object(s) in the image: {object_list} (YOLOv5). Vegetation analysis skipped.")
            response = {
                'true_label': None,
                'vegetation': None,
                'green': None,
                'fertility': None,
                'recommendation': 'unsafe',
                'reason': f'Critical object detected: {object_list}. Vegetation analysis skipped.',
                'vari': None,
                'warnings': warning_msgs,
                'soil_type': soil_type,
                'detections': object_detections,
                'detection_count': len(object_detections),
                'detection_status': detection_status,
            }
            if vis_url:
                response['visualization_url'] = vis_url
            print(f"[DEBUG] Early return: unsafe due to detected critical object(s): {object_list}")
            return jsonify(response)
        # --- Green/Brown Mask Visualization moved below (after vegetation analysis) ---
        # --- NEW: Green/Brown Mask Visualization ---
        green_mask_url = None
        brown_mask_url = None
        segmentation_overlay_url = None
        if visualize:
            # Green mask overlay
            green_overlay = img_np.copy()
            green_mask = (img_np[:,:,1] > 100) & (img_np[:,:,1] > img_np[:,:,0]) & (img_np[:,:,1] > img_np[:,:,2])
            green_overlay[~green_mask] = [0, 0, 0]
            green_overlay_filename = f"green_mask_{file.filename or 'output.jpg'}"
            green_overlay_path = os.path.join(vis_dir, green_overlay_filename)
            cv2.imwrite(green_overlay_path, cv2.cvtColor(green_overlay, cv2.COLOR_RGB2BGR))
            green_mask_url = f"/visualizations/{green_overlay_filename}"
            # Brown mask overlay
            brown_overlay = img_np.copy()
            brown_mask = (
                (img_np[:,:,0] > 90) & (img_np[:,:,1] > 60) & (img_np[:,:,2] < 70) &
                (img_np[:,:,0] > img_np[:,:,1]) & (img_np[:,:,1] > img_np[:,:,2])
            )
            brown_overlay[~brown_mask] = [0, 0, 0]
            brown_overlay_filename = f"brown_mask_{file.filename or 'output.jpg'}"
            brown_overlay_path = os.path.join(vis_dir, brown_overlay_filename)
            cv2.imwrite(brown_overlay_path, cv2.cvtColor(brown_overlay, cv2.COLOR_RGB2BGR))
            brown_mask_url = f"/visualizations/{brown_overlay_filename}"
           
            if segmentation_overlay and hasattr(results, 'masks') and results.masks is not None:
                try:
                    mask_img = img_np.copy()
                    masks = results.masks.data.cpu().numpy() 
                    for mask in masks:
                        colored_mask = np.zeros_like(mask_img)
                        colored_mask[mask > 0.5] = [0, 255, 0]
                        mask_img = cv2.addWeighted(mask_img, 1.0, colored_mask, 0.5, 0)
                    seg_overlay_filename = f"segmentation_overlay_{file.filename or 'output.jpg'}"
                    seg_overlay_path = os.path.join(vis_dir, seg_overlay_filename)
                    cv2.imwrite(seg_overlay_path, cv2.cvtColor(mask_img, cv2.COLOR_RGB2BGR))
                    segmentation_overlay_url = f"/visualizations/{seg_overlay_filename}"
                    print(f"[DEBUG] Saved segmentation overlay to {seg_overlay_path}", flush=True)
                except Exception as e:
                    print(f"[ERROR] Segmentation overlay failed: {e}")
       
    except Exception as e:
        warning_msgs.append(f'YOLOv5 person detection failed: {str(e)}')
        detection_status = 'unavailable' if yolo_model is None else 'error'
        print(f'[ERROR] YOLOv5 detection failed: {e}')

    try:
        gray = np.array(img.convert('L'))
        laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        if laplacian_var < 100:
            warning_msgs.append("Image appears blurry. Please upload a clearer image for better assessment.")
    except ImportError:
        warning_msgs.append("cv2 not installed: blur detection skipped.")
    except Exception:
        warning_msgs.append("Blur detection failed.")

    ndvi = None
    try:
        red   = img_np[:,:,0].astype(float)
        green = img_np[:,:,1].astype(float)
        blue  = img_np[:,:,2].astype(float)
       
        vari = (green - red) / (green + red - blue + 1e-5)
        vari = np.clip(vari, -1.0, 1.0)
        ndvi_mean = float(np.mean(vari))
        ndvi_mean = round(ndvi_mean, 3)
    except Exception:
        ndvi_mean = None
        warning_msgs.append("VARI calculation failed.")

    green_mask = (img_np[:,:,1] > 100) & (img_np[:,:,1] > img_np[:,:,0]) & (img_np[:,:,1] > img_np[:,:,2])
    green_percent = float(np.sum(green_mask)) / green_mask.size * 100
    green_percent = round(green_percent, 2)

    brown_mask = (
        (img_np[:,:,0] > 90) & (img_np[:,:,1] > 60) & (img_np[:,:,2] < 70) &
        (img_np[:,:,0] > img_np[:,:,1]) & (img_np[:,:,1] > img_np[:,:,2])
    )
    brown_percent = float(np.sum(brown_mask)) / brown_mask.size * 100
    brown_percent = round(brown_percent, 2)

    vegetation = green_percent
    soil_like_percent = 0 
    soil_features = classify_soil_color_and_structure(img_np, green_mask)
    soil_texture = soil_texture_score(img_np, green_mask)

    multi_layer_enabled = request.form.get('multi_layer', 'true').lower() == 'true'
    multi_layer_result = None
    comprehensive_fertility = None
    
    try:
        print(f"[DEBUG] Attempting enhanced Phase 1 soil analysis (multi-layer: {multi_layer_enabled})")
        
        try:
            from soil_helpers import enhanced_color_analysis
            print(f"[DEBUG] enhanced_color_analysis imported successfully")
        except ImportError as e:
            print(f"[DEBUG] Failed to import enhanced_color_analysis: {e}")
            raise
        
        try:
            from soil_helpers import advanced_texture_analysis
            print(f"[DEBUG] advanced_texture_analysis imported successfully")
        except ImportError as e:
            print(f"[DEBUG] Failed to import advanced_texture_analysis: {e}")
            raise
        
        try:
            from soil_helpers import enhanced_soil_classification
            print(f"[DEBUG] enhanced_soil_classification imported successfully")
        except ImportError as e:
            print(f"[DEBUG] Failed to import enhanced_soil_classification: {e}")
            raise
    
        if multi_layer_enabled:
            try:
                from soil_helpers import multi_layer_soil_analysis
                print(f"[DEBUG] Starting multi-layer soil analysis")
                multi_layer_result = multi_layer_soil_analysis(img_np, green_mask)
                print(f"[DEBUG] Multi-layer analysis completed: {multi_layer_result.get('analysis_mode', 'unknown')}")
                
                if 'multi_layer_analysis' in multi_layer_result:
                    comprehensive_fertility = get_comprehensive_fertility_assessment(multi_layer_result['multi_layer_analysis'])
                    print(f"[DEBUG] Comprehensive fertility assessment: {comprehensive_fertility.get('overall_fertility', 'unknown')}")
                
            except Exception as e:
                print(f"[DEBUG] Multi-layer analysis failed: {e}")
                multi_layer_result = {'error': str(e)}
        
        print(f"[DEBUG] All imports successful, starting analysis")
     
        try:
            color_features = enhanced_color_analysis(img_np, green_mask)
            print(f"[DEBUG] Enhanced color features extracted successfully")
        except Exception as e:
            print(f"[DEBUG] Enhanced color analysis failed: {e}")
            raise
   
        try:
            texture_features = advanced_texture_analysis(img_np, green_mask)
            print(f"[DEBUG] Advanced texture features extracted successfully")
        except Exception as e:
            print(f"[DEBUG] Advanced texture analysis failed: {e}")
            raise
     
        try:
            soil_result = enhanced_soil_classification(color_features, texture_features)
            print(f"[DEBUG] Enhanced soil classification completed successfully")
        except Exception as e:
            print(f"[DEBUG] Enhanced soil classification failed: {e}")
            raise
        
        print(f"[DEBUG] Enhanced soil analysis result: {soil_result}")
      
        soil_type = soil_result['soil_type']
        confidence = soil_result['confidence']
        fertility_level, fertility_confidence = soil_result['fertility_level']
        
        print(f"[DEBUG] Final soil analysis: type={soil_type}, confidence={confidence:.2f}, fertility={fertility_level}")
        
    except ImportError as e:
        print(f"[DEBUG] Enhanced soil analysis not available, using fallback: {e}")
        
        from soil_helpers import classify_soil_type
        soil_type = classify_soil_type(img_np, green_mask, soil_texture)
        confidence = 0.7
        fertility_level = "Medium Fertility"
        fertility_confidence = confidence
    except Exception as e:
        print(f"[DEBUG] Enhanced soil analysis failed with exception, using fallback: {e}")
        
        from soil_helpers import classify_soil_type
        soil_type = classify_soil_type(img_np, green_mask, soil_texture)
        confidence = 0.7
        fertility_level = "Medium Fertility"
        fertility_confidence = confidence
    except Exception as e:
        soil_type = 'unknown'
        warning_msgs.append(f'Soil type classification failed: {str(e)}')
        print(f"[DEBUG] Exception in classify_soil_type: {e}")

    fertility = None 

    def normalize_soil_texture(val):
        
        return min(val / 50.0, 1.0) * 100

    def normalize_ndvi(val):
        if val is None:
            return 0
        return min(max((val + 1) / 2, 0), 1) * 100

    normalized_soil_texture = normalize_soil_texture(soil_texture)
    normalized_ndvi = normalize_ndvi(ndvi_mean)

    print(f"[DEBUG] CNN soil label: {cnn_soil_pred_label}")
    print(f"[DEBUG] CNN confident: {cnn_confident}")

    if true_label:
        import re
        true_label_raw = true_label  # Save for debug
        true_label = true_label.replace('_', ' ').replace('-', ' ')
        true_label = re.sub(r'\s+', ' ', true_label).strip().lower()
        
        label_map = {
            'barren': 'barren',
            'barren land': 'barren',
            'barrenland': 'barren',
            'barren_area': 'barren',
            'barren-area': 'barren',
            'barren.': 'barren',
            'barren ': 'barren',
            'barren land ': 'barren',
            'barren area': 'barren',
            'semi vegetative': 'semi vegetative',
            'semivegetative': 'semi vegetative',
            'semi-vegetative': 'semi vegetative',
            'semi vegetative land': 'semi vegetative',
            'semi vegetated': 'semi vegetative',
            'semi vegetative area': 'semi vegetative',
            'semi vegetative.': 'semi vegetative',
            'semi vegetative ': 'semi vegetative',
            'semi vegetative land ': 'semi vegetative',
            'semi vegetative area ': 'semi vegetative',
            'semi_vegetative': 'semi vegetative',
            'semi_vegetative_land': 'semi vegetative',
            'semi_vegetative_area': 'semi vegetative',
            'semi-vegetative-land': 'semi vegetative',
            'semi-vegetative-area': 'semi vegetative',
            'suspected fertile': 'suspected fertile',
            'suspected fertile land': 'suspected fertile',
            'fertile': 'suspected fertile',
            'fertile land': 'suspected fertile',
            'suspectedfertile': 'suspected fertile',
            'suspected fertile.': 'suspected fertile',
            'suspected fertile ': 'suspected fertile',
            'suspected_fertile': 'suspected fertile',
            'suspected_fertile_land': 'suspected fertile',
            'fertile_land': 'suspected fertile',
            'fertile.': 'suspected fertile',
            'fertile ': 'suspected fertile',
        }
        mapped_label = label_map.get(true_label, true_label)
        print(f"[DEBUG] true_label extracted: '{true_label}' (mapped: '{mapped_label}') from filename: '{file.filename}' (raw: '{true_label_raw}')", flush=True)
        print(f"[DEBUG] green_percent: {green_percent}, brown_percent: {brown_percent}", flush=True)
        true_label = mapped_label

    avg_r, avg_g, avg_b = soil_features['avg_r'], soil_features['avg_g'], soil_features['avg_b']
    is_deep_brown = soil_features['is_brown'] and soil_features['is_dark']
    is_desert_like = soil_features['is_desert']
    is_red_soil = soil_features['is_reddish']
 
    has_structure = soil_texture > 20
    is_dark = soil_features['is_dark']

    soil_like_mask = (
        ((img_np[:,:,0] > 90) & (img_np[:,:,1] > 60) & (img_np[:,:,2] < 70) & (img_np[:,:,0] > img_np[:,:,1]) & (img_np[:,:,1] > img_np[:,:,2])) |  # brown
        ((img_np[:,:,0] > 120) & (img_np[:,:,1] < 90) & (img_np[:,:,2] < 90)) |  # reddish
        ((img_np[:,:,0] > 150) & (img_np[:,:,1] > 130) & (img_np[:,:,2] > 100)) |  # desert
        ((img_np[:,:,0] < 110) & (img_np[:,:,1] < 110) & (img_np[:,:,2] < 110))    # dark
    )
    soil_like_percent = float(np.sum(soil_like_mask)) / soil_like_mask.size * 100
    soil_like_percent = round(soil_like_percent, 2)

    if soil_like_percent < 15 and not detected_critical:
        recommendation = None
        reason = 'Failed to analyse image. Unidentified category.'
        mean_color = [avg_r, avg_g, avg_b]
        laplacian_variance = soil_texture
        return jsonify({
            'true_label': None,
            'vegetation': None,
            'green': None,
            'fertility': None,
            'recommendation': recommendation,
            'reason': reason,
            'vari': None,
            'warnings': warning_msgs,
            'mean_color': mean_color,
            'laplacian_variance': laplacian_variance,
            'soil_type': soil_type,
            'soil_like_percent': soil_like_percent
        })

    cnn_soil_pred_label = None
    cnn_soil_pred_prob = None
    cnn_confident = False
   
    if cnn_soil_model is not None and cnn_soil_class_names is not None and soil_like_percent >= 15:
        try:
            pil_img = Image.fromarray(img_np)
            input_tensor = cnn_soil_transform(pil_img).unsqueeze(0)
            with torch.no_grad():
                outputs = cnn_soil_model(input_tensor)
                probs = torch.nn.functional.softmax(outputs, dim=1)
                pred_idx = torch.argmax(probs, dim=1).item()
                cnn_soil_pred_label = cnn_soil_class_names[pred_idx]
                cnn_soil_pred_prob = probs[0, pred_idx].item()
            print(f"[CNN SOIL MODEL] Predicted: {cnn_soil_pred_label} (prob={cnn_soil_pred_prob:.2f})")
            
            if cnn_soil_pred_prob > 0.7:
                true_label = cnn_soil_pred_label
                cnn_confident = True
        except Exception as e:
            print(f"[CNN SOIL MODEL] Inference failed: {e}")
   
    if cnn_confident and cnn_soil_pred_label:
        print(f"[DEBUG] Entered CNN confident block")
        print(f"[DEBUG] CNN RAW LABEL: {cnn_soil_pred_label}, PROB: {cnn_soil_pred_prob}")
        normalized_label = cnn_soil_pred_label.replace('-', ' ').replace('_', ' ').lower().strip()
        print(f"[DEBUG] CNN NORMALIZED LABEL: {normalized_label}")
        if normalized_label == 'barren':
            recommendation = 'unsafe'
            reason = 'Barren land detected: not recommended for planting.'
        elif normalized_label == 'semi vegetative':
            recommendation = 'possible'
            reason = 'Moderate probability of planting. Some vegetation present, but further soil improvement is recommended.'
        elif normalized_label == 'suspected fertile':
            recommendation = 'good'
            reason = 'High probability of planting. Land appears fertile, but further analysis is needed.'
        else:
            recommendation = None
            reason = f'Unknown prediction: {cnn_soil_pred_label}'
        
        # Apply color-based classification fix to correct CNN misclassifications
        try:
            from color_based_classification_fix import apply_color_based_fix
            from data_collection import collect_soil_sample, get_data_stats
            print(f"[DEBUG] About to apply color-based fix...")
            print(f"[DEBUG] Input: cnn_soil_pred_label='{cnn_soil_pred_label}', cnn_confident={cnn_confident}, type={type(cnn_confident)}")
            
            # Ensure cnn_confident is a number
            confidence_value = float(cnn_confident) if cnn_confident is not None else 0.0
            
            corrected_label, corrected_confidence = apply_color_based_fix(
                cnn_soil_pred_label, confidence_value, img_np, green_mask
            )
            
            print(f"[DEBUG] Color fix result: {cnn_soil_pred_label} -> {corrected_label}")
            print(f"[DEBUG] Color fix confidence: {confidence_value} -> {corrected_confidence}")
            
            # Collect data for retraining
            try:
                # Get image data for collection - use visualization path
                image_data = None
                image_path = None
                
                # Use the saved visualization image path
                if 'visualization_path' in analysis_result:
                    image_path = analysis_result['visualization_path']
                elif 'visualization' in analysis_result:
                    image_path = analysis_result['visualization']
                else:
                    # Fallback to default visualization path
                    image_path = os.path.join('visualizations', f'detected_{request.form.get("request_id", "unknown")}.jpeg')
                
                # Read the saved image file
                if image_path and os.path.exists(image_path):
                    with open(image_path, 'rb') as f:
                        image_data = f.read()
                
                if image_data:
                    # Get color analysis for data collection
                    from color_based_classification_fix import ColorBasedSoilClassifier
                    classifier = ColorBasedSoilClassifier()
                    color_analysis = classifier.analyze_soil_color(img_np, green_mask)
                    
                    # Get multi-layer data
                    depth_cm = None
                    num_layers = None
                    if 'multi_layer_analysis' in analysis_result:
                        mla = analysis_result['multi_layer_analysis']
                        if 'scanning_depth' in mla:
                            depth_cm = mla['scanning_depth'].get('depth_centimeters')
                        num_layers = mla.get('num_layers')
                    
                    # Collect sample data with correct image path
                    sample_id = collect_soil_sample(
                        image_data=image_data,
                        original_label=cnn_soil_pred_label,
                        corrected_label=corrected_label,
                        cnn_confidence=confidence_value,
                        color_analysis=color_analysis,
                        fertility_percent=float(fertility),
                        depth_cm=depth_cm,
                        num_layers=num_layers,
                        visualization_path=image_path
                    )
                    
                    print(f"[DATA COLLECTION] Collected sample: {sample_id}")
                    print(f"[DATA COLLECTION] Using image path: {image_path}")
                    
                    # Log data collection stats periodically
                    stats = get_data_stats()
                    if stats.get('total_samples', 0) % 10 == 0 and stats.get('total_samples', 0) > 0:
                        print(f"[DATA COLLECTION] Stats: {stats['total_samples']} samples, "
                              f"{stats['corrections']} corrections, "
                              f"{stats['verification_rate']:.1%} verified")
                else:
                    print(f"[DATA COLLECTION] No image data found at {image_path}")
                
            except Exception as e:
                print(f"[DATA COLLECTION] Error collecting data: {e}")
            
            # Update labels if correction was made
            if corrected_label != cnn_soil_pred_label:
                cnn_soil_pred_label = corrected_label
                cnn_confident = corrected_confidence
                normalized_label = corrected_label.lower().replace(' ', '_')
                print(f"[DEBUG] Applied color-based correction: {corrected_label}")
            else:
                print(f"[DEBUG] No color-based correction needed")
        except ImportError as e:
            print(f"[DEBUG] Color-based fix not available: {e}")
        except Exception as e:
            print(f"[DEBUG] Color-based fix failed: {e}")
            import traceback
            traceback.print_exc()
        
        # Calculate fertility based on CNN prediction with dynamic calculation
        if normalized_label == 'barren':
            # Barren areas - should be very low fertility under 30%
            base_fertility = (
                0.4 * green_percent +      # 40% weight - vegetation is most important
                0.2 * soil_like_percent +   # 20% weight - soil characteristics
                0.2 * normalized_soil_texture + # 20% weight - soil structure
                0.2 * normalized_ndvi       # 20% weight - vegetation index
            )
            # Barren soil should be under 30% fertility
            fertility = max(0, min(base_fertility * 0.3, 29))  # Cap at 29% max
            print(f"[DEBUG] Barren CNN fertility: {fertility} (base: {base_fertility:.2f}, capped at 29%)")
        elif normalized_label == 'semi vegetative':
            # Semi-vegetative areas - should be 30% to 60%
            base_fertility = (
                0.4 * green_percent +      # 40% weight - vegetation is most important
                0.2 * soil_like_percent +   # 20% weight - soil characteristics
                0.2 * normalized_soil_texture + # 20% weight - soil structure
                0.2 * normalized_ndvi       # 20% weight - vegetation index
            )
            # Semi-vegetative soil should be 30% to 60%
            fertility = max(30, min(base_fertility * 0.8, 60))  # Range: 30% to 60%
            print(f"[DEBUG] Semi-vegetative CNN fertility: {fertility} (base: {base_fertility:.2f}, range 30-60%)")
        elif normalized_label == 'suspected fertile':
            # Suspected fertile areas - should be 80% or higher
            base_fertility = (
                0.4 * green_percent +      # 40% weight - vegetation is most important
                0.2 * soil_like_percent +   # 20% weight - soil characteristics
                0.2 * normalized_soil_texture + # 20% weight - soil structure
                0.2 * normalized_ndvi       # 20% weight - vegetation index
            )
            # Ensure suspected fertile soil is 80% or higher
            if soil_like_percent > 40 and normalized_soil_texture > 50:
                fertility = max(80, min(base_fertility * 1.3, 95))  # 30% bonus, minimum 80%, max 95%
                print(f"[DEBUG] Suspected fertile CNN fertility: {fertility} (base: {base_fertility:.2f}, bonus applied)")
            else:
                fertility = max(80, min(base_fertility * 1.2, 90))  # 20% bonus, minimum 80%, max 90%
                print(f"[DEBUG] Suspected fertile CNN fertility: {fertility} (base: {base_fertility:.2f}, range applied)")
        else:
            # Default case - use standard formula with reasonable bounds
            base_fertility = (
                0.4 * green_percent +      # 40% weight - vegetation is most important
                0.2 * soil_like_percent +   # 20% weight - soil characteristics
                0.2 * normalized_soil_texture + # 20% weight - soil structure
                0.2 * normalized_ndvi       # 20% weight - vegetation index
            )
            fertility = max(10, min(base_fertility, 80))  # Range: 10% to 80%
            print(f"[DEBUG] Default CNN fertility: {fertility} (base: {base_fertility:.2f}, bounded)")
        
        fertility = max(0, min(100, round(fertility, 2)))
        print(f"[DEBUG] Final CNN-based fertility: {fertility}")
        
        mean_color = [avg_r, avg_g, avg_b]
        laplacian_variance = soil_texture
        
        # Build enhanced soil analysis data for all cases
        enhanced_soil_analysis_data = {
            'soil_type': soil_type,
            'confidence': confidence,
            'fertility_level': fertility_level,
            'fertility_confidence': fertility_confidence,
            'color_features': {k: (v.tolist() if hasattr(v, 'tolist') else float(v) if hasattr(v, 'item') else v) 
                            for k, v in (color_features if 'color_features' in locals() else {}).items()},
            'texture_features': {k: (float(v) if hasattr(v, 'item') else v) 
                             for k, v in (texture_features if 'texture_features' in locals() else {}).items()},
            'classification_scores': soil_result['all_scores'] if 'soil_result' in locals() and 'all_scores' in soil_result else {}
        }
        
        # Build response data
        response_data = {
            'true_label': true_label,
            'vegetation': vegetation,
            'green': green_percent,
            'fertility': fertility,
            'recommendation': recommendation,
            'reason': reason,
            'vari': ndvi_mean,
            'warnings': warning_msgs,
            'mean_color': mean_color,
            'laplacian_variance': laplacian_variance,
            'soil_like_percent': soil_like_percent,
            'cnn_soil_pred_label': cnn_soil_pred_label,
            'cnn_soil_pred_prob': cnn_soil_pred_prob,
            'detections': object_detections,
            'detection_count': len(object_detections),
            'detection_status': detection_status,
            # Enhanced Phase 1 results - included in ALL cases
            'enhanced_soil_analysis': enhanced_soil_analysis_data,
            **({'visualization_url': vis_url} if visualize and 'vis_url' in locals() and vis_url else {}),
            **({'segmentation_overlay_url': segmentation_overlay_url} if visualize and segmentation_overlay_url else {})
        }
        
        print(f"[DEBUG] Final response fertility: {response_data['fertility']} (CNN calculated: {fertility})")
        
        # Add multi-layer analysis results if available
        if multi_layer_result and multi_layer_result.get('analysis_mode') == 'multi_layer_enhanced':
            response_data['multi_layer_analysis'] = multi_layer_result
            if comprehensive_fertility:
                response_data['comprehensive_fertility'] = comprehensive_fertility
                # Update fertility with comprehensive assessment if available (but not for barren, semi vegetative, or suspected fertile soil)
                print(f"[DEBUG] Checking override - cnn_soil_pred_label: '{cnn_soil_pred_label}'")
                print(f"[DEBUG] Checking override - normalized_label: '{normalized_label}'")
                if 'weighted_score' in comprehensive_fertility and normalized_label not in ['barren', 'semi vegetative', 'suspected fertile']:
                    response_data['fertility'] = comprehensive_fertility['weighted_score'] * 100
                    response_data['comprehensive_fertility_level'] = comprehensive_fertility['overall_fertility']
                    print(f"[DEBUG] Comprehensive fertility OVERRIDE applied: {response_data['fertility']}")
                else:
                    print(f"[DEBUG] Comprehensive fertility SKIPPED for {normalized_label}")
        
        print(f"[DEBUG] FINAL fertility being sent to frontend: {response_data['fertility']}")
        
        return jsonify(response_data)

    # Overwrite or append result in CSV
    new_row = {
        'category': true_label,
        'filename': filename,
        'true_label': true_label,
        'vegetation': vegetation,
        'green': green_percent,
        'fertility': fertility,
        'recommendation': recommendation,
        'reason': reason,
        'vari': ndvi_mean,
        'warnings': '; '.join(warning_msgs),
        'cnn_soil_pred_label': cnn_soil_pred_label,
        'cnn_soil_pred_prob': cnn_soil_pred_prob
    }
    if os.path.exists(CSV_FILE):
        df = pd.read_csv(CSV_FILE)
        # Remove any existing row with same category and filename
        if 'category' in df.columns and 'filename' in df.columns:
            df = df[~((df['category'].astype(str).str.lower() == str(true_label)) & (df['filename'] == filename))]
        new_df = pd.DataFrame([new_row])
        # Only include new_df if it has at least one non-NA value
        if new_df.notna().values.any():
            df = pd.concat([df, new_df], ignore_index=True)
        # else, just keep df as is
        df.to_csv(CSV_FILE, index=False)
    else:
        pd.DataFrame([new_row]).to_csv(CSV_FILE, index=False)

    # --- Add enhanced Phase 1 soil analysis results to response ---
    response_data = {
        'true_label': true_label,
        'vegetation': vegetation,
        'green': green_percent,
        'fertility': fertility,
        'recommendation': recommendation,
        'reason': reason,
        'vari': ndvi_mean,
        'warnings': warning_msgs,
        'mean_color': mean_color,
        'laplacian_variance': laplacian_variance,
        'soil_type': soil_type,
        'soil_like_percent': soil_like_percent,
        'cnn_soil_pred_label': cnn_soil_pred_label,
        'cnn_soil_pred_prob': cnn_soil_pred_prob,
        'detections': object_detections,
        'detection_count': len(object_detections),
        'detection_status': detection_status,
        # Enhanced Phase 1 results
        'enhanced_soil_analysis': {
            'soil_type': soil_type,
            'confidence': confidence,
            'fertility_level': fertility_level,
            'fertility_confidence': fertility_confidence,
            'color_features': color_features if 'color_features' in locals() else {},
            'texture_features': texture_features if 'texture_features' in locals() else {},
            'classification_scores': soil_result['all_scores'] if 'soil_result' in locals() and 'all_scores' in soil_result else {}
        },
        **({'visualization_url': vis_url} if visualize and 'vis_url' in locals() and vis_url else {}),
        **({'green_mask_url': green_mask_url} if visualize and green_mask_url else {}),
        **({'brown_mask_url': brown_mask_url} if visualize and brown_mask_url else {}),
        **({'segmentation_overlay_url': segmentation_overlay_url} if visualize and segmentation_overlay_url else {})
    }
    
    # Add multi-layer analysis results if available
    if multi_layer_result and multi_layer_result.get('analysis_mode') == 'multi_layer_enhanced':
        response_data['multi_layer_analysis'] = multi_layer_result
        if comprehensive_fertility:
            response_data['comprehensive_fertility'] = comprehensive_fertility
            # Update fertility with comprehensive assessment if available (but not for barren, semi vegetative, or suspected fertile soil)
            print(f"[DEBUG] Multi-depth checking override - cnn_soil_pred_label: '{cnn_soil_pred_label}'")
            print(f"[DEBUG] Multi-depth checking override - normalized_label: '{normalized_label}'")
            if 'weighted_score' in comprehensive_fertility and normalized_label not in ['barren', 'semi vegetative', 'suspected fertile']:
                response_data['fertility'] = comprehensive_fertility['weighted_score'] * 100
                response_data['comprehensive_fertility_level'] = comprehensive_fertility['overall_fertility']
                print(f"[DEBUG] Multi-depth Comprehensive fertility OVERRIDE applied: {response_data['fertility']}")
            else:
                print(f"[DEBUG] Multi-depth Comprehensive fertility SKIPPED for {normalized_label}")
    
    return jsonify(response_data)

@app.route('/detect', methods=['POST'])
def detect_objects():
    """Run YOLO object detection on an uploaded image without soil classification."""
    uploaded_file = request.files.get('file')
    if uploaded_file is None or not uploaded_file.filename:
        return jsonify({'error': "Missing image upload in 'file' field"}), 400

    if yolo_model is None:
        return jsonify({'error': 'YOLO detection model is unavailable'}), 503

    try:
        image = load_image_with_orientation(uploaded_file.stream)
        image_array = np.array(image.convert('RGB'))
    except Exception as e:
        return jsonify({'error': f'Invalid or unreadable image: {str(e)}'}), 400

    try:
        enhanced_image = enhance_image_clahe(image_array)
        results = yolo_model(enhanced_image, size=640)
        detections_table = results.pandas().xyxy[0]
        detections = [
            {
                'class': str(row['name']),
                'confidence': float(row['confidence']),
                'bbox': {
                    'xmin': float(row['xmin']),
                    'ymin': float(row['ymin']),
                    'xmax': float(row['xmax']),
                    'ymax': float(row['ymax']),
                },
            }
            for _, row in detections_table.iterrows()
        ]
    except Exception as e:
        app.logger.exception("YOLO detection failed")
        return jsonify({'error': f'YOLO detection failed: {str(e)}'}), 500

    critical_keywords = {
        'person', 'human', 'man', 'woman', 'boy', 'girl', 'child', 'face',
        'laptop', 'computer', 'monitor', 'screen', 'tv', 'tablet', 'notebook',
        'phone', 'cell phone', 'cellphone',
    }
    critical_detections = [
        detection for detection in detections
        if any(
            keyword in detection['class'].strip().lower().replace('_', ' ').replace('-', ' ')
            for keyword in critical_keywords
        )
    ]
    return jsonify({
        'detections': detections,
        'detection_count': len(detections),
        'critical_objects_detected': bool(critical_detections),
        'critical_detections': critical_detections,
    })

@app.route('/visualizations/list', methods=['GET'])
def list_visualizations():
    """List all visualization images"""
    try:
        print("[DEBUG] Listing visualizations...")
        
        viz_dir = 'visualizations'
        if not os.path.exists(viz_dir):
            return jsonify({'visualizations': []})
        
        visualizations = []
        
        for filename in os.listdir(viz_dir):
            if filename.lower().endswith(('.jpg', '.jpeg', '.png')):
                filepath = os.path.join(viz_dir, filename)
                
                # Get file stats
                stat = os.stat(filepath)
                
                # Determine visualization type based on filename
                viz_type = 'detection'  # default
                if 'segmentation' in filename.lower():
                    viz_type = 'segmentation'
                elif 'heatmap' in filename.lower():
                    viz_type = 'heatmap'
                elif 'layer' in filename.lower():
                    viz_type = 'layer_boundaries'
                
                visualizations.append({
                    'filename': filename,
                    'url': f'/visualizations/{filename}',
                    'timestamp': datetime.fromtimestamp(stat.st_mtime).isoformat(),
                    'size': stat.st_size,
                    'type': viz_type
                })
        
        # Sort by timestamp (newest first)
        visualizations.sort(key=lambda x: x['timestamp'], reverse=True)
        
        print(f"[DEBUG] Found {len(visualizations)} visualizations")
        
        return jsonify({
            'visualizations': visualizations,
            'total_count': len(visualizations)
        })
        
    except Exception as e:
        print(f"[ERROR] Error listing visualizations: {e}")
        return jsonify({'error': str(e)}), 500

@app.route("/visualizations/<filename>")
def serve_visualization(filename):
    """Serve visualization images"""
    try:
        viz_dir = 'visualizations'
        filepath = os.path.join(viz_dir, filename)
        
        if not os.path.exists(filepath):
            return jsonify({'error': 'Visualization not found'}), 404
        
        return send_file(filepath, as_attachment=False)
        
    except Exception as e:
        print(f"[ERROR] Error serving visualization {filename}: {e}")
        return jsonify({'error': str(e)}), 500

@app.route('/visualizations/<path:filename>')
def get_visualization(filename):
    vis_dir = os.path.join(os.path.dirname(__file__), 'visualizations')
    return send_from_directory(vis_dir, filename)

@app.route("/api/test", methods=["GET"])
def test():
    print("[DEBUG] Test endpoint accessed!", flush=True)
    return "Backend is working!"

@app.route('/analyze-surface', methods=['POST'])
def analyze_surface():
    """Estimate visible soil texture without running depth or object analysis."""
    img_np, upload_error = load_analysis_upload()
    if upload_error is not None:
        return upload_error

    green_mask = (
        (img_np[:, :, 1] > 100)
        & (img_np[:, :, 1] > img_np[:, :, 0])
        & (img_np[:, :, 1] > img_np[:, :, 2])
    )
    try:
        if soil_texture_model is not None:
            soil_image = Image.fromarray(img_np)
            input_tensor = soil_texture_transform(soil_image).unsqueeze(0)
            with torch.no_grad():
                probabilities = torch.softmax(soil_texture_model(input_tensor), dim=1)[0].cpu().tolist()
            best_index = int(np.argmax(probabilities))
            soil_classification = {
                'soil_type': soil_texture_class_names[best_index],
                'confidence': round(float(probabilities[best_index]), 4),
                'scores': {
                    class_name: round(float(probabilities[index]), 4)
                    for index, class_name in enumerate(soil_texture_class_names)
                },
                'classification_method': 'trained_texture_cnn',
                'limitation': 'Model confidence is not a laboratory measurement; verify texture with a field or laboratory test.'
            }
        else:
            soil_classification = classify_visual_soil_texture(img_np, green_mask)
    except Exception as error:
        app.logger.exception("Surface soil classification failed")
        return jsonify({'error': 'Surface soil classification failed', 'details': str(error)}), 500

    return jsonify({
        'analysis_type': 'surface_soil_texture',
        'soil_classification': soil_classification,
        'planting_guidance': get_soil_crop_guidance(soil_classification['soil_type'])
    })

@app.route('/analyze-depth', methods=['POST'])
def analyze_depth():
    """Analyze visible soil layers and relative depth without surface classification."""
    img_np, upload_error = load_analysis_upload()
    if upload_error is not None:
        return upload_error

    try:
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer

        depth_result = MultiLayerSoilAnalyzer().detect_soil_layers(img_np)
    except Exception as error:
        app.logger.exception("Standalone soil depth analysis failed")
        return jsonify({'error': 'Soil depth analysis failed', 'details': str(error)}), 500

    return jsonify({
        'analysis_type': 'soil_depth',
        'depth_analysis': depth_result
    })

@app.route('/analyze-multi-layer', methods=['POST'])
def analyze_multi_layer():
    """
    Dedicated multi-layer soil analysis endpoint
    Provides detailed layer-by-layer analysis beyond surface scanning
    """
    print(f"[DEBUG] Received request to /analyze-multi-layer endpoint", flush=True)
    
    try:
        # File validation and loading (reuse existing logic)
        file = request.files['file']
        max_size = 25 * 1024 * 1024  # 25 MB
        if 'content-length' in request.headers:
            try:
                content_length = int(request.headers['content-length'])
                if content_length > max_size:
                    return jsonify({'error': 'File too large. Max 25MB allowed.'}), 413
            except Exception:
                pass
        
        # Load and process image
        img = load_image_with_orientation(file.stream)
        img_np = np.array(img)
        
        # Get parameters
        visualize = request.form.get('visualize', 'false').lower() == 'true'
        depth_analysis = request.form.get('depth_analysis', 'true').lower() == 'true'
        
        # Create green mask for soil detection
        green_mask = (img_np[:,:,1] > 100) & (img_np[:,:,1] > img_np[:,:,0]) & (img_np[:,:,1] > img_np[:,:,2])
        
        # Perform multi-layer analysis
        try:
            from soil_helpers import multi_layer_soil_analysis, get_comprehensive_fertility_assessment
            
            print("[DEBUG] Starting dedicated multi-layer analysis...")
            multi_layer_result = multi_layer_soil_analysis(img_np, green_mask)
            
            if 'error' in multi_layer_result:
                return jsonify({
                    'error': 'Multi-layer analysis failed',
                    'details': multi_layer_result['error'],
                    'fallback_available': 'fallback_analysis' in multi_layer_result
                }), 500
            
            # Get comprehensive fertility assessment
            comprehensive_fertility = None
            if 'multi_layer_analysis' in multi_layer_result:
                comprehensive_fertility = get_comprehensive_fertility_assessment(multi_layer_result['multi_layer_analysis'])
            
            # Generate visualizations if requested
            visualizations = {}
            if visualize:
                try:
                    visualizations = generate_multi_layer_visualizations(img_np, multi_layer_result, green_mask)
                except Exception as e:
                    print(f"[ERROR] Visualization generation failed: {e}")
                    visualizations = {'error': str(e)}
            
            # Build comprehensive response
            response = {
                'analysis_type': 'multi_layer_detailed',
                'multi_layer_analysis': multi_layer_result,
                'comprehensive_fertility': comprehensive_fertility,
                'visualizations': visualizations,
                'analysis_parameters': {
                    'depth_analysis_enabled': depth_analysis,
                    'visualization_enabled': visualize,
                    'image_dimensions': img_np.shape[:2]
                },
                'recommendations': generate_comprehensive_recommendations(multi_layer_result, comprehensive_fertility)
            }
            
            print(f"[DEBUG] Multi-layer analysis completed successfully")
            return jsonify(response)
            
        except ImportError as e:
            return jsonify({
                'error': 'Multi-layer analysis not available',
                'details': str(e),
                'suggestion': 'Ensure multi_layer_soil_analysis module is properly installed'
            }), 503
        except Exception as e:
            print(f"[ERROR] Multi-layer analysis failed: {e}")
            return jsonify({
                'error': 'Analysis failed',
                'details': str(e)
            }), 500
            
    except Exception as e:
        print(f"[ERROR] Request processing failed: {e}")
        return jsonify({'error': f'Request processing failed: {str(e)}'}), 400

def generate_multi_layer_visualizations(img_np, multi_layer_result, green_mask):
    """Generate visualizations for multi-layer analysis"""
    visualizations = {}
    vis_dir = os.path.join(os.path.dirname(__file__), 'visualizations')
    os.makedirs(vis_dir, exist_ok=True)
    
    try:
        import cv2
        
        # Layer boundary visualization
        if 'multi_layer_analysis' in multi_layer_result and 'layers' in multi_layer_result['multi_layer_analysis']:
            layers = multi_layer_result['multi_layer_analysis']['layers']
            
            # Create layer boundary overlay
            layer_vis = img_np.copy()
            colors = [(255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (255, 0, 255), (0, 255, 255)]
            
            for i, layer in enumerate(layers):
                y_start = layer.get('start_y', 0)
                y_end = layer.get('end_y', img_np.shape[0])
                color = colors[i % len(colors)]
                
                # Draw layer boundary
                cv2.line(layer_vis, (0, y_start), (img_np.shape[1], y_start), color, 2)
                cv2.line(layer_vis, (0, y_end), (img_np.shape[1], y_end), color, 2)
                
                # Add layer label
                layer_type = layer.get('type', 'unknown')
                cv2.putText(layer_vis, layer_type, (10, y_start + 20), 
                           cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)
            
            # Save layer visualization
            layer_filename = f"multi_layer_{int(time.time())}.jpg"
            layer_path = os.path.join(vis_dir, layer_filename)
            cv2.imwrite(layer_path, cv2.cvtColor(layer_vis, cv2.COLOR_RGB2BGR))
            visualizations['layer_boundaries'] = f"/visualizations/{layer_filename}"
            
            # Fertility heatmap
            fertility_heatmap = create_fertility_heatmap(img_np, layers)
            if fertility_heatmap:
                heat_filename = f"fertility_heatmap_{int(time.time())}.jpg"
                heat_path = os.path.join(vis_dir, heat_filename)
                cv2.imwrite(heat_path, cv2.cvtColor(fertility_heatmap, cv2.COLOR_RGB2BGR))
                visualizations['fertility_heatmap'] = f"/visualizations/{heat_filename}"
        
        return visualizations
        
    except Exception as e:
        print(f"[ERROR] Visualization generation failed: {e}")
        return {'error': str(e)}

def create_fertility_heatmap(img_np, layers):
    """Create a fertility heatmap based on layer analysis"""
    try:
        import cv2
        
        heatmap = img_np.copy()
        
        for layer in layers:
            y_start = layer.get('start_y', 0)
            y_end = layer.get('end_y', img_np.shape[0])
            fertility_score = layer.get('fertility_score', 0.5)
            
            # Map fertility to color (red=low, yellow=medium, green=high)
            if fertility_score > 0.7:
                color = [0, 255, 0, 128]  # Green with transparency
            elif fertility_score > 0.4:
                color = [255, 255, 0, 128]  # Yellow with transparency
            else:
                color = [255, 0, 0, 128]  # Red with transparency
            
            # Apply color overlay to layer region
            overlay = np.zeros_like(heatmap)
            overlay[y_start:y_end, :] = color[:3]
            
            # Blend with original image
            alpha = 0.3  # Transparency factor
            heatmap[y_start:y_end, :] = (
                alpha * overlay[y_start:y_end, :] + 
                (1 - alpha) * heatmap[y_start:y_end, :]
            ).astype(np.uint8)
        
        return heatmap
        
    except Exception as e:
        print(f"[ERROR] Fertility heatmap creation failed: {e}")
        return None

def generate_comprehensive_recommendations(multi_layer_result, comprehensive_fertility):
    """Generate comprehensive recommendations based on multi-layer analysis"""
    recommendations = {
        'immediate_actions': [],
        'short_term_goals': [],
        'long_term_strategy': [],
        'priority_level': 'medium'
    }
    
    try:
        if 'layer_recommendations' in multi_layer_result:
            layer_recs = multi_layer_result['layer_recommendations']
            
            # Immediate actions from priority actions
            recommendations['immediate_actions'] = layer_recs.get('priority_actions', [])
            
            # Short-term goals based on overall strategy
            strategy = layer_recs.get('overall_strategy', '')
            if strategy == 'major_improvement_needed':
                recommendations['short_term_goals'].extend([
                    'Focus on building organic matter',
                    'Implement cover cropping',
                    'Add soil amendments'
                ])
                recommendations['priority_level'] = 'high'
            elif strategy == 'targeted_improvement':
                recommendations['short_term_goals'].extend([
                    'Address specific layer issues',
                    'Monitor soil health indicators'
                ])
                recommendations['priority_level'] = 'medium'
            else:  # maintain_fertility
                recommendations['short_term_goals'].extend([
                    'Maintain current practices',
                    'Regular soil testing'
                ])
                recommendations['priority_level'] = 'low'
            
            # Long-term strategy
            recommendations['long_term_strategy'] = layer_recs.get('long_term_management', [])
        
        # Add fertility-based recommendations
        if comprehensive_fertility:
            overall_fertility = comprehensive_fertility.get('overall_fertility', '')
            if 'Low' in overall_fertility or 'Very Low' in overall_fertility:
                recommendations['immediate_actions'].append('Comprehensive soil remediation required')
                recommendations['priority_level'] = 'critical'
            elif 'High' in overall_fertility or 'Very High' in overall_fertility:
                recommendations['short_term_goals'].append('Maintain and protect high fertility levels')
        
        return recommendations
        
    except Exception as e:
        print(f"[ERROR] Recommendation generation failed: {e}")
        return recommendations

@app.route('/analyze-frame', methods=['POST'])
def analyze_frame():
    """
    Real-time video frame analysis endpoint for live object detection
    Accepts base64 encoded image frames and returns YOLO/CNN detections
    """
    print(f"[DEBUG] Received request to /analyze-frame endpoint", flush=True)
    print(f"[DEBUG] Request method: {request.method}", flush=True)
    
    try:
        # Get JSON data from request
        if not request.is_json:
            return jsonify({'error': 'Request must be JSON'}), 400
            
        data = request.get_json()
        if not data or 'frame' not in data:
            return jsonify({'error': 'Missing frame data in request'}), 400
            
        base64_frame = data.get('frame')
        timestamp = data.get('timestamp', time.time())
        analysis_type = data.get('analysis_type', 'real-time')
        
        print(f"[DEBUG] Received frame (length: {len(base64_frame)} chars)", flush=True)
        print(f"[DEBUG] Timestamp: {timestamp}", flush=True)
        print(f"[DEBUG] Analysis type: {analysis_type}", flush=True)
        
        # Decode base64 frame
        try:
            # Remove data URL prefix if present
            if 'base64,' in base64_frame:
                base64_frame = base64_frame.split('base64,')[1]
                
            image_data = base64.b64decode(base64_frame)
            image = Image.open(BytesIO(image_data))
            print(f"[DEBUG] Successfully decoded frame: {image.size}", flush=True)
        except Exception as e:
            print(f"[ERROR] Failed to decode frame: {e}", flush=True)
            return jsonify({'error': 'Invalid frame data'}), 400
            
        # Convert to numpy array for YOLO
        frame_array = np.array(image)
        if len(frame_array.shape) == 3 and frame_array.shape[2] == 3:
            # RGB image, convert to BGR for OpenCV
            frame_array = cv2.cvtColor(frame_array, cv2.COLOR_RGB2BGR)
        elif len(frame_array.shape) == 3 and frame_array.shape[2] == 4:
            # RGBA image, convert to BGR
            frame_array = cv2.cvtColor(frame_array, cv2.COLOR_RGBA2BGR)
            
        print(f"[DEBUG] Frame shape for YOLO: {frame_array.shape}", flush=True)
        
        # Perform YOLO detection AND soil analysis
        detections = []
        soil_analysis = None
        
        if yolo_model is not None and TORCH_AVAILABLE:
            try:
                print(f"[DEBUG] Running YOLO detection...", flush=True)
                
                # Run inference
                results = yolo_model(frame_array)
                
                # Process results
                if results is not None and len(results) > 0:
                    # Handle different YOLO result formats
                    if hasattr(results, 'xyxy') and len(results.xyxy) > 0:
                        # YOLOv5 format
                        detections_tensor = results.xyxy[0]
                        for detection in detections_tensor:
                            if len(detection) >= 6:
                                x1, y1, x2, y2, conf, cls = detection[:6]
                                if conf > 0.3:  # Confidence threshold
                                    class_name = yolo_model.names[int(cls)] if hasattr(yolo_model, 'names') else f"object_{int(cls)}"
                                    detections.append({
                                        'class': class_name,
                                        'confidence': float(conf),
                                        'bbox': {
                                            'xmin': float(x1),
                                            'ymin': float(y1),
                                            'xmax': float(x2),
                                            'ymax': float(y2)
                                        }
                                    })
                    elif isinstance(results, list):
                        # Alternative format
                        for result in results:
                            if hasattr(result, 'confidence') and result.confidence > 0.3:
                                detections.append({
                                    'class': getattr(result, 'name', 'object'),
                                    'confidence': float(result.confidence),
                                    'bbox': {
                                        'xmin': float(getattr(result, 'xmin', 0)),
                                        'ymin': float(getattr(result, 'ymin', 0)),
                                        'xmax': float(getattr(result, 'xmax', 100)),
                                        'ymax': float(getattr(result, 'ymax', 100))
                                    }
                                })
                    
                print(f"[DEBUG] YOLO detected {len(detections)} objects", flush=True)
                
            except Exception as e:
                print(f"[ERROR] YOLO detection failed: {e}", flush=True)
                # Continue with empty detections
                
        else:
            print(f"[DEBUG] YOLO model not available", flush=True)
        
        # Perform soil analysis on the same frame
        try:
            print(f"[DEBUG] Running soil analysis...", flush=True)
            
            # Convert frame back to PIL Image for soil analysis
            if len(frame_array.shape) == 3:
                # Convert BGR back to RGB for soil analysis
                rgb_frame = cv2.cvtColor(frame_array, cv2.COLOR_BGR2RGB)
                soil_image = Image.fromarray(rgb_frame)
            else:
                soil_image = image
            
            # Run soil classification (reuse existing soil analysis logic)
            if TORCH_AVAILABLE:
                try:
                    # Use existing soil analysis pipeline
                    from soil_helpers import soil_texture_score, classify_soil_color_and_structure
                    
                    # Calculate soil metrics
                    mean_color = np.mean(frame_array, axis=(0, 1))
                    laplacian_variance = cv2.Laplacian(frame_array, cv2.CV_64F).var()
                    
                    # Soil texture and color analysis
                    texture_score = soil_texture_score(mean_color)
                    color_structure = classify_soil_color_and_structure(mean_color)
                    
                    # CNN soil prediction (if available)
                    cnn_soil_pred_label = "Unknown"
                    cnn_soil_pred_prob = 0.0
                    
                    # Try CNN prediction if model is available
                    try:
                        # This would use your existing CNN model for soil classification
                        # For now, we'll use a simple classification based on color
                        if mean_color[0] > 100 and mean_color[1] > 80 and mean_color[2] < 60:  # Brownish
                            cnn_soil_pred_label = "Loamy Soil"
                            cnn_soil_pred_prob = 0.7
                        elif mean_color[0] > 120 and mean_color[1] > 100 and mean_color[2] > 80:  # Light brown
                            cnn_soil_pred_label = "Sandy Soil"
                            cnn_soil_pred_prob = 0.6
                        elif mean_color[0] < 80 and mean_color[1] < 60 and mean_color[2] < 40:  # Dark
                            cnn_soil_pred_label = "Clay Soil"
                            cnn_soil_pred_prob = 0.8
                        else:
                            cnn_soil_pred_label = "Mixed Soil"
                            cnn_soil_pred_prob = 0.5
                    except Exception as cnn_error:
                        print(f"[DEBUG] CNN soil prediction failed: {cnn_error}", flush=True)
                    
                    # Determine soil fertility and recommendations
                    fertility = "Moderate"
                    recommendation = "Soil appears suitable for general planting"
                    
                    if cnn_soil_pred_prob > 0.7:
                        if cnn_soil_pred_label == "Loamy Soil":
                            fertility = "High"
                            recommendation = "Excellent soil quality - suitable for most crops"
                        elif cnn_soil_pred_label == "Sandy Soil":
                            fertility = "Low-Moderate"
                            recommendation = "Add organic matter to improve water retention"
                        elif cnn_soil_pred_label == "Clay Soil":
                            fertility = "Moderate-High"
                            recommendation = "Good for water retention, ensure proper drainage"
                    
                    soil_analysis = {
                        'soil_type': cnn_soil_pred_label,
                        'confidence': cnn_soil_pred_prob,
                        'fertility': fertility,
                        'recommendation': recommendation,
                        'texture_score': texture_score,
                        'color_structure': color_structure,
                        'mean_color': mean_color.tolist(),
                        'laplacian_variance': laplacian_variance
                    }
                    
                    print(f"[DEBUG] Soil analysis completed: {cnn_soil_pred_label} ({cnn_soil_pred_prob:.2f})", flush=True)
                    
                except Exception as soil_error:
                    print(f"[ERROR] Soil analysis failed: {soil_error}", flush=True)
                    soil_analysis = {
                        'soil_type': 'Unknown',
                        'confidence': 0.0,
                        'fertility': 'Unknown',
                        'recommendation': 'Unable to analyze soil',
                        'error': str(soil_error)
                    }
            else:
                print(f"[DEBUG] PyTorch not available for soil analysis", flush=True)
                soil_analysis = {
                    'soil_type': 'Unknown',
                    'confidence': 0.0,
                    'fertility': 'Unknown',
                    'recommendation': 'PyTorch not available for soil analysis'
                }
                
        except Exception as e:
            print(f"[ERROR] Soil analysis failed: {e}", flush=True)
            soil_analysis = {
                'soil_type': 'Error',
                'confidence': 0.0,
                'fertility': 'Error',
                'recommendation': f'Soil analysis failed: {str(e)}'
            }
            
        # Prepare response with both object detections and soil analysis
        response_data = {
            'timestamp': timestamp,
            'analysis_type': analysis_type,
            'detections': detections,
            'soil_analysis': soil_analysis,
            'frame_processed': True,
            'detection_count': len(detections),
            'has_soil_data': soil_analysis is not None
        }
        
        # Add summary if objects detected or soil analyzed
        summary_parts = []
        if detections:
            detected_classes = [d['class'] for d in detections]
            summary_parts.append(f"Objects: {', '.join(detected_classes)}")
            
        if soil_analysis and soil_analysis.get('soil_type') != 'Unknown':
            summary_parts.append(f"Soil: {soil_analysis['soil_type']}")
            
        if summary_parts:
            response_data['summary'] = ' | '.join(summary_parts)
            
        print(f"[DEBUG] Returning {len(detections)} object detections and soil analysis", flush=True)
        
        return jsonify(response_data)
        
    except Exception as e:
        print(f"[ERROR] Frame analysis failed: {e}", flush=True)
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Analysis failed: {str(e)}'}), 500

@app.route("/api/ping", methods=["GET", "POST"])
def ping():
    print("[DEBUG] Ping endpoint accessed!", flush=True)
    print(f"[DEBUG] Method: {request.method}", flush=True)
    print(f"[DEBUG] Headers: {dict(request.headers)}", flush=True)
    return jsonify({"status": "ok", "message": "Backend is reachable"})

@app.route('/validate-accuracy', methods=['POST'])
def validate_accuracy():
    """
    Validate accuracy by analyzing same sample multiple times
    Tests consistency and reliability of multi-depth analysis
    """
    print(f"[DEBUG] Received request to /validate-accuracy endpoint", flush=True)
    
    try:
        # File validation and loading
        file = request.files['file']
        max_size = 25 * 1024 * 1024  # 25 MB
        if 'content-length' in request.headers:
            try:
                content_length = int(request.headers['content-length'])
                if content_length > max_size:
                    return jsonify({'error': 'File too large. Max 25MB allowed.'}), 413
            except Exception:
                pass
        
        # Read and process image
        image_bytes = file.read()
        image_array = cv2.imdecode(np.frombuffer(image_bytes, np.uint8), cv2.IMREAD_COLOR)
        
        if image_array is None:
            return jsonify({'error': 'Unable to read image file'}), 400
        
        # Get number of tests from request (default 5)
        num_tests = int(request.form.get('num_tests', 5))
        if num_tests < 3 or num_tests > 10:
            num_tests = 5
        
        print(f"[DEBUG] Starting accuracy validation with {num_tests} tests", flush=True)
        
        # Initialize multi-layer analyzer
        from multi_layer_soil_analysis import MultiLayerSoilAnalyzer
        analyzer = MultiLayerSoilAnalyzer()
        
        # Run validation analysis
        validation_result = analyzer.validate_sample_accuracy(image_array, num_tests=num_tests)
        
        if 'error' in validation_result:
            return jsonify({'error': validation_result['error']}), 500
        
        print(f"[DEBUG] Validation completed successfully", flush=True)
        print(f"[DEBUG] Overall accuracy: {validation_result['validation_summary']['overall_accuracy_score']}%", flush=True)
        
        return jsonify({
            'validation_result': validation_result,
            'success': True,
            'message': f'Accuracy validation completed with {num_tests} tests'
        })
        
    except Exception as e:
        print(f"[ERROR] Validation failed: {str(e)}", flush=True)
        return jsonify({'error': f'Validation failed: {str(e)}'}), 500

@app.route("/", methods=["GET"])
def index():
    print("[DEBUG] Root endpoint accessed!", flush=True)
    return jsonify({"status": "Backend running", "endpoints": ["/analyze", "/api/test", "/"]})

@app.route("/socket-test", methods=["GET"])
def socket_test():
    return """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Greenspace Socket.IO Test</title>
  <style>
    body { font: 16px system-ui, sans-serif; max-width: 48rem; margin: 3rem auto; padding: 0 1rem; }
    #status { padding: 1rem; border-radius: .4rem; background: #eee; white-space: pre-wrap; }
    .ok { background: #d8f3dc !important; }
    .error { background: #ffe0e0 !important; }
  </style>
</head>
<body>
  <h1>Greenspace Socket.IO Test</h1>
  <p>This page connects to the backend and sends a Socket.IO ping event.</p>
  <div id="status">Connecting...</div>
  <script src="https://cdn.socket.io/4.7.5/socket.io.min.js"
          onerror="document.getElementById('status').textContent='Could not load the Socket.IO client library. Check internet access and reload.'; document.getElementById('status').className='error';"></script>
  <script>
    const status = document.getElementById('status');
    if (typeof io === 'undefined') {
      status.textContent = 'Socket.IO client library did not load.';
      status.className = 'error';
      throw new Error('Socket.IO client library did not load');
    }
    const socket = io();
    let pingTimer;
    socket.on('connect', () => {
      status.textContent = 'Connected. Waiting for ping response...';
      status.className = '';
      socket.emit('socket_ping', { timestamp: Date.now() });
      clearTimeout(pingTimer);
      pingTimer = setTimeout(() => {
        status.textContent = 'Connected, but no socket_pong response was received.';
        status.className = 'error';
      }, 5000);
    });
    socket.on('socket_pong', (result) => {
      clearTimeout(pingTimer);
      status.textContent = 'SUCCESS: Socket.IO connected and received socket_pong.\\n' +
        JSON.stringify(result, null, 2);
      status.className = 'ok';
    });
    socket.on('connect_error', (error) => {
      status.textContent = 'Connection failed: ' + error.message;
      status.className = 'error';
    });
    socket.on('disconnect', (reason) => {
      clearTimeout(pingTimer);
      status.textContent = 'Disconnected: ' + reason;
      status.className = 'error';
    });
  </script>
</body>
</html>"""

print('Registered routes:')
for rule in app.url_map.iter_rules():
    print(rule)

@app.route("/openapi.json", methods=["GET"])
def openapi_spec():
    return send_from_directory(
        os.path.dirname(__file__),
        "openapi.json",
        mimetype="application/json",
    )

if __name__ == "__main__":
    print(f"[CONFIG] Starting SocketIO server on {BACKEND_IP}:8080")
    socketio.run(app, host=BACKEND_IP, port=8080, debug=False)
