const express = require('express');
const axios = require('axios');
const FormData = require('form-data');
const multer = require('multer');
const { db, bucket, admin } = require('../firebase');
const { requireAuth } = require('../middleware');
const { questions } = require('../data/mchat');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });
const ML_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// GET /api/screening/mchat  -> list of questions (risk answers are not exposed)
router.get('/mchat', (req, res) => {
  res.json(questions.map(({ id, text }) => ({ id, text })));
});

// Risk bands follow the M-CHAT-R scoring: 0-2 low, 3-7 medium, 8-20 high
function riskLevel(score) {
  if (score <= 2) return 'low';
  if (score <= 7) return 'medium';
  return 'high';
}

// POST /api/screening/mchat  body: { childId, answers: { "1": "yes", "2": "no", ... } }
router.post('/mchat', requireAuth, async (req, res, next) => {
  try {
    const { childId, answers } = req.body;
    if (!childId || !answers) return res.status(400).json({ error: 'childId and answers are required' });

    let score = 0;
    const flagged = [];
    for (const q of questions) {
      const a = String(answers[q.id] || '').toLowerCase();
      if (!['yes', 'no'].includes(a)) return res.status(400).json({ error: `Answer missing/invalid for question ${q.id}` });
      if (a === q.riskAnswer) { score += 1; flagged.push(q.id); }
    }

    const result = {
      userId: req.user.uid,
      childId,
      type: 'mchat',
      score,
      risk: riskLevel(score),
      flaggedQuestions: flagged,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    const ref = await db.collection('screenings').add(result);
    res.status(201).json({ id: ref.id, score, risk: result.risk, flaggedQuestions: flagged,
      disclaimer: 'This is a screening tool, not a diagnosis. Please consult a pediatrician or specialist.' });
  } catch (err) { next(err); }
});

// POST /api/screening/video  multipart: video file + childId
// Stores the video in Firebase Storage, sends it to the Python ML service, saves the result.
router.post('/video', requireAuth, upload.single('video'), async (req, res, next) => {
  try {
    const { childId } = req.body;
    if (!req.file || !childId) return res.status(400).json({ error: 'video file and childId are required' });

    // 1. Save the raw video (private) in Firebase Storage
    const path = `videos/${req.user.uid}/${childId}/${Date.now()}-${req.file.originalname}`;
    await bucket.file(path).save(req.file.buffer, { contentType: req.file.mimetype });

    // 2. Forward to the ML service for behavioural analysis
    const form = new FormData();
    form.append('video', req.file.buffer, { filename: req.file.originalname, contentType: req.file.mimetype });
    const { data: analysis } = await axios.post(`${ML_URL}/analyze`, form, {
      headers: form.getHeaders(), maxBodyLength: Infinity, timeout: 5 * 60 * 1000,
    });

    // 3. Persist the result
    const doc = {
      userId: req.user.uid, childId, type: 'video', videoPath: path,
      metrics: analysis.metrics, risk: analysis.risk, notes: analysis.notes,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    const ref = await db.collection('screenings').add(doc);
    res.status(201).json({ id: ref.id, metrics: analysis.metrics, risk: analysis.risk, notes: analysis.notes,
      disclaimer: 'Automated video analysis is experimental and not a diagnosis.' });
  } catch (err) { next(err); }
});

// GET /api/screening/history/:childId
router.get('/history/:childId', requireAuth, async (req, res, next) => {
  try {
    const snap = await db.collection('screenings')
      .where('userId', '==', req.user.uid)
      .where('childId', '==', req.params.childId)
      .orderBy('createdAt', 'desc').get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) { next(err); }
});

module.exports = router;
