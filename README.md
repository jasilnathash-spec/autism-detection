# Autism Connect - Backend (Phases 1-3)

```
autism-connect/
├── backend/            Node.js + Express API (Firebase Auth, Firestore, Storage)
│   └── src/
│       ├── server.js
│       ├── firebase.js
│       ├── middleware.js        (Firebase token auth, error handler)
│       ├── data/mchat.js        (20 M-CHAT style questions + scoring key)
│       └── routes/
│           ├── screening.js     (M-CHAT scoring, video upload -> ML service, history)
│           └── children.js      (child profiles, milestones for the dashboard)
├── ml_service/         Python FastAPI + OpenCV + MediaPipe video analysis
└── firestore.rules
```

## Setup

1. Create a Firebase project; enable Authentication (Email/Password), Firestore and Storage.
2. Download a service-account key, save as `backend/serviceAccountKey.json`.
3. `cd backend && cp .env.example .env` and fill in values, then `npm install`.
4. `cd ml_service && python -m venv venv && source venv/bin/activate && pip install -r requirements.txt`
5. Run both:
   - `cd ml_service && uvicorn main:app --port 8000`
   - `cd backend && npm run dev`
6. Check: `curl http://localhost:5000/health`

## API (all except `/mchat` GET need `Authorization: Bearer <Firebase ID token>`)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/screening/mchat | Questionnaire questions |
| POST | /api/screening/mchat | `{childId, answers:{1:"yes",...}}` -> score + risk |
| POST | /api/screening/video | multipart `video`, `childId` -> behavioural metrics + risk |
| GET | /api/screening/history/:childId | Past screenings |
| POST/GET | /api/children | Child profiles |
| POST/GET | /api/children/:id/milestones | Milestones for dashboard |

Note: `GET /history` needs a Firestore composite index (userId, childId, createdAt desc);
Firebase prints a one-click link in the server log the first time it runs.

## Important notes
- The M-CHAT questions here are paraphrased for the prototype; use the official licensed
  M-CHAT-R/F text for the real app.
- The video analysis is a rule-based prototype using explainable metrics, not a diagnostic model.
  For the final project, train a TensorFlow classifier on a labelled dataset and swap it into
  `risk_from_metrics`. Always show the "screening, not diagnosis" disclaimer in the app.
