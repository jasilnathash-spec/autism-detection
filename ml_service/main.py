"""
Video behavioural analysis service for Autism Connect.

Uses MediaPipe Face Mesh + OpenCV to extract simple, explainable behavioural
markers from a short video of a child:
  - face_presence_ratio : how often the face is visible / oriented to camera
  - gaze_toward_camera  : approximate eye-contact ratio (iris centred in eye)
  - head_turn_variability: how much the head orientation changes (name-response proxy)
  - repetitive_motion   : periodic, high-energy frame-to-frame motion (stimming proxy)

IMPORTANT: this is a rule-based PROTOTYPE for a screening aid. It is not a
trained diagnostic model. To go further, replace `risk_from_metrics` with a
model trained on a clinically labelled dataset (e.g. TensorFlow classifier).
"""
import os
import tempfile

import cv2
import mediapipe as mp
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile

app = FastAPI(title="Autism Connect ML Service")
mp_face = mp.solutions.face_mesh

# Face-mesh landmark indices (with refine_landmarks=True)
LEFT_EYE = (33, 133)      # outer, inner corner
RIGHT_EYE = (362, 263)
LEFT_IRIS = 468
RIGHT_IRIS = 473
NOSE_TIP, LEFT_CHEEK, RIGHT_CHEEK = 1, 234, 454

MAX_FRAMES = 600  # cap work per video


def iris_ratio(lm, eye, iris_idx):
    """Position of iris between eye corners: ~0.5 means looking straight ahead."""
    a, b, iris = lm[eye[0]], lm[eye[1]], lm[iris_idx]
    width = b.x - a.x
    return 0.5 if width == 0 else (iris.x - a.x) / width


def yaw_estimate(lm):
    """Rough head yaw: nose position relative to cheeks (0 = frontal)."""
    left, right, nose = lm[LEFT_CHEEK].x, lm[RIGHT_CHEEK].x, lm[NOSE_TIP].x
    width = right - left
    return 0.0 if width == 0 else (nose - left) / width - 0.5


def analyze_video(path: str) -> dict:
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        raise ValueError("Could not open video")
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    step = max(int(fps // 5), 1)  # sample ~5 frames per second

    total = detected = gaze_hits = 0
    yaws, motion_energy = [], []
    prev_gray = None

    with mp_face.FaceMesh(static_image_mode=False, max_num_faces=1, refine_landmarks=True) as mesh:
        idx = 0
        while cap.isOpened() and total < MAX_FRAMES:
            ok, frame = cap.read()
            if not ok:
                break
            if idx % step:
                idx += 1
                continue
            idx += 1
            total += 1

            small = cv2.resize(frame, (320, int(frame.shape[0] * 320 / frame.shape[1])))
            gray = cv2.GaussianBlur(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), (5, 5), 0)
            if prev_gray is not None:
                motion_energy.append(float(np.mean(cv2.absdiff(gray, prev_gray))))
            prev_gray = gray

            res = mesh.process(cv2.cvtColor(small, cv2.COLOR_BGR2RGB))
            if not res.multi_face_landmarks:
                continue
            lm = res.multi_face_landmarks[0].landmark
            detected += 1
            yaw = yaw_estimate(lm)
            yaws.append(yaw)
            l, r = iris_ratio(lm, LEFT_EYE, LEFT_IRIS), iris_ratio(lm, RIGHT_EYE, RIGHT_IRIS)
            if abs(yaw) < 0.12 and 0.38 < l < 0.62 and 0.38 < r < 0.62:
                gaze_hits += 1
    cap.release()

    if total == 0:
        raise ValueError("Video contains no readable frames")

    repetitive = 0.0
    if len(motion_energy) > 16:
        m = np.array(motion_energy) - np.mean(motion_energy)
        ac = np.correlate(m, m, mode="full")[len(m) - 1:]
        ac = ac / (ac[0] + 1e-9)
        repetitive = float(np.max(ac[3:15]))  # periodic motion at ~0.6-3s lags

    return {
        "frames_analyzed": total,
        "face_presence_ratio": round(detected / total, 3),
        "gaze_toward_camera": round(gaze_hits / max(detected, 1), 3),
        "head_turn_variability": round(float(np.std(yaws)) if yaws else 0.0, 3),
        "repetitive_motion": round(max(repetitive, 0.0), 3),
    }


def risk_from_metrics(m: dict):
    """Transparent rule-based scoring (placeholder for a trained model)."""
    points, notes = 0, []
    if m["gaze_toward_camera"] < 0.25:
        points += 2; notes.append("Limited eye contact toward the camera was observed.")
    if m["face_presence_ratio"] < 0.4:
        points += 1; notes.append("Face was often turned away from or absent from the camera.")
    if m["repetitive_motion"] > 0.6:
        points += 2; notes.append("Highly repetitive, periodic movement was detected.")
    if m["head_turn_variability"] < 0.02 and m["face_presence_ratio"] >= 0.4:
        points += 1; notes.append("Very little head movement/orientation change was observed.")
    risk = "low" if points <= 1 else "medium" if points <= 3 else "high"
    if not notes:
        notes.append("No notable behavioural markers were detected in this clip.")
    return risk, notes


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/analyze")
async def analyze(video: UploadFile = File(...)):
    suffix = os.path.splitext(video.filename or "")[1] or ".mp4"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(await video.read())
        path = tmp.name
    try:
        metrics = analyze_video(path)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    finally:
        os.remove(path)  # do not keep the child's video on the ML server
    risk, notes = risk_from_metrics(metrics)
    return {"metrics": metrics, "risk": risk, "notes": notes}
