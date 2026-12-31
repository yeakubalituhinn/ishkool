import json
import os
import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Ishkool OMR Evaluation Service")

allowed_origin = os.getenv("ALLOWED_ORIGIN", "http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[allowed_origin],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

LABELS = ["ক", "খ", "গ", "ঘ"]
MAX_FILE_BYTES = 8 * 1024 * 1024  # 8 MB


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/evaluate-omr")
async def evaluate_omr(
    file: UploadFile = File(...),
    answer_key: str = Form(...),
    negative_mark: float = Form(0.25),
    choices_per_q: int = Form(4),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image uploads are supported.")

    if choices_per_q < 2 or choices_per_q > len(LABELS):
        raise HTTPException(status_code=400, detail="Invalid choices_per_q value.")

    contents = await file.read()
    if len(contents) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="Image file is too large (max 8MB).")

    try:
        keys = json.loads(answer_key)
        if not isinstance(keys, list) or not all(isinstance(k, str) for k in keys):
            raise ValueError("answer_key must be a JSON string array")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="Invalid answer_key JSON.") from exc

    np_arr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode image.")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    thresh = cv2.threshold(blurred, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)[1]

    contours, _ = cv2.findContours(thresh.copy(), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    question_bubbles = []

    for c in contours:
        (_, _, w, h) = cv2.boundingRect(c)
        aspect_ratio = w / float(h)
        if w >= 15 and h >= 15 and 0.8 <= aspect_ratio <= 1.25:
            question_bubbles.append(c)

    question_bubbles = sorted(question_bubbles, key=lambda c: cv2.boundingRect(c)[1])

    total_q = len(keys)
    correct = 0
    wrong = 0
    multiple_touch = 0
    attempted = 0
    details = []

    for q_idx in range(min(total_q, len(question_bubbles) // choices_per_q)):
        row_bubbles = question_bubbles[q_idx * choices_per_q : (q_idx + 1) * choices_per_q]
        row_bubbles = sorted(row_bubbles, key=lambda c: cv2.boundingRect(c)[0])

        filled_indices = []
        for opt_idx, c in enumerate(row_bubbles):
            mask = np.zeros(thresh.shape, dtype="uint8")
            cv2.drawContours(mask, [c], -1, 255, -1)
            mask = cv2.bitwise_and(thresh, thresh, mask=mask)
            total_pixels = cv2.countNonZero(mask)
            area = cv2.contourArea(c)
            if area > 0 and (total_pixels / area) > 0.60:
                filled_indices.append(opt_idx)

        correct_label = keys[q_idx]

        if len(filled_indices) == 0:
            details.append({"qNo": q_idx + 1, "marked": "ফাঁকা", "key": correct_label, "status": "SKIPPED"})
        elif len(filled_indices) > 1:
            attempted += 1
            multiple_touch += 1
            wrong += 1
            marked_str = "-".join([LABELS[i] for i in filled_indices])
            details.append({"qNo": q_idx + 1, "marked": marked_str, "key": correct_label, "status": "MULTIPLE"})
        else:
            attempted += 1
            marked_label = LABELS[filled_indices[0]]
            if marked_label == correct_label:
                correct += 1
                details.append({"qNo": q_idx + 1, "marked": marked_label, "key": correct_label, "status": "CORRECT"})
            else:
                wrong += 1
                details.append({"qNo": q_idx + 1, "marked": marked_label, "key": correct_label, "status": "WRONG"})

    final_score = round(correct - (wrong * negative_mark), 2)

    return {
        "total": total_q,
        "attempted": attempted,
        "correct": correct,
        "wrong": wrong,
        "multipleTouch": multiple_touch,
        "score": final_score,
        "details": details,
    }
