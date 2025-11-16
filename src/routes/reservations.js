import { Router } from 'express';
import Reservation from '../models/Reservation.js';
import Equipment from '../models/Equipment.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

function overlaps(aStart, aEnd, bStart, bEnd) {
  return (aStart < bEnd) && (bStart < aEnd);
}


router.get('/', requireAuth, async (req, res) => {
  const items = await Reservation.find({ userId: req.user.id }).sort({ start: -1 });
  res.json(items);
});

router.get('/admin', requireAuth, requireRole('admin','supervisor'), async (req, res) => {
  const { status } = req.query;
  const q = status ? { status } : {};
  const items = await Reservation.find(q).sort({ start: -1 });
  res.json(items);
});


router.post('/', requireAuth, async (req, res) => {
  const { equipmentId, start, end, reason } = req.body;
  if (!equipmentId || !start || !end) return res.status(400).json({ error: 'equipmentId, start, end required' });

  const eq = await Equipment.findById(equipmentId);
  if (!eq) return res.status(404).json({ error: 'Equipment not found' });
  if (eq.status !== 'available') return res.status(400).json({ error: `Equipment status is ${eq.status}` });

  const s = new Date(start), e = new Date(end);
  if (!(s < e)) return res.status(400).json({ error: 'Invalid time range' });

  const conflicts = await Reservation.find({ equipmentId, status: { $in: ['pending','approved'] } });
  const hasConflict = conflicts.some(r => overlaps(s, e, new Date(r.start), new Date(r.end)));
  if (hasConflict) return res.status(409).json({ error: 'Time slot already taken' });

  const item = await Reservation.create({ equipmentId, userId: req.user.id, start: s, end: e, reason, status: 'pending' });
  res.status(201).json(item);
});

router.patch('/:id/cancel', requireAuth, async (req, res) => {
  const r = await Reservation.findById(req.params.id);
  if (!r) return res.status(404).json({ error: 'Not found' });
  if (String(r.userId) !== String(req.user.id) && req.user.role !== 'admin')
    return res.status(403).json({ error: 'Forbidden' });
  r.status = 'cancelled';
  await r.save();
  res.json(r);
});

router.patch('/:id/approve', requireAuth, requireRole('admin','supervisor'), async (req, res) => {
  const r = await Reservation.findById(req.params.id);
  if (!r) return res.status(404).json({ error: 'Not found' });

  const conflicts = await Reservation.find({
    equipmentId: r.equipmentId,
    status: 'approved',
    _id: { $ne: r._id }
  });
  const hasConflict = conflicts.some(x =>
    new Date(r.start) < new Date(x.end) && new Date(x.start) < new Date(r.end)
  );
  if (hasConflict) return res.status(409).json({ error: 'Conflicts with an existing approved reservation' });

  r.status = 'approved';
  await r.save();
  res.json(r);
});

router.patch('/:id/reject', requireAuth, requireRole('admin','supervisor'), async (req, res) => {
  const r = await Reservation.findById(req.params.id);
  if (!r) return res.status(404).json({ error: 'Not found' });
  r.status = 'rejected';
  await r.save();
  res.json(r);
});

export default router;
