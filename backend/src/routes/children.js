const express = require('express');
const { db, admin } = require('../firebase');
const { requireAuth } = require('../middleware');

const router = express.Router();
router.use(requireAuth);

// Create a child profile under the logged-in parent
router.post('/', async (req, res, next) => {
  try {
    const { name, dateOfBirth, gender } = req.body;
    if (!name || !dateOfBirth) return res.status(400).json({ error: 'name and dateOfBirth are required' });
    const ref = await db.collection('children').add({
      userId: req.user.uid, name, dateOfBirth, gender: gender || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    res.status(201).json({ id: ref.id });
  } catch (err) { next(err); }
});

router.get('/', async (req, res, next) => {
  try {
    const snap = await db.collection('children').where('userId', '==', req.user.uid).get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) { next(err); }
});

// Milestones feed the personalized dashboard
router.post('/:id/milestones', async (req, res, next) => {
  try {
    const child = await db.collection('children').doc(req.params.id).get();
    if (!child.exists || child.data().userId !== req.user.uid) return res.status(404).json({ error: 'Child not found' });
    const { title, achieved, date } = req.body;
    const ref = await child.ref.collection('milestones').add({
      title, achieved: !!achieved, date: date || new Date().toISOString(),
    });
    res.status(201).json({ id: ref.id });
  } catch (err) { next(err); }
});

router.get('/:id/milestones', async (req, res, next) => {
  try {
    const child = await db.collection('children').doc(req.params.id).get();
    if (!child.exists || child.data().userId !== req.user.uid) return res.status(404).json({ error: 'Child not found' });
    const snap = await child.ref.collection('milestones').orderBy('date', 'desc').get();
    res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (err) { next(err); }
});

module.exports = router;
