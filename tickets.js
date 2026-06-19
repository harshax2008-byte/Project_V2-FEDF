const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// @route    GET api/tickets/stats
// @desc     Get ticket count stats for dashboard
// @access   Private
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const stats = await db.all(
      `SELECT status, COUNT(*) as count 
       FROM tickets 
       WHERE user_id = ? 
       GROUP BY status`,
      [req.user.id]
    );

    // Format stats response
    const formattedStats = {
      total: 0,
      pending: 0,
      inProgress: 0,
      resolved: 0
    };

    stats.forEach(row => {
      formattedStats.total += row.count;
      if (row.status === 'Pending') formattedStats.pending = row.count;
      else if (row.status === 'In Progress') formattedStats.inProgress = row.count;
      else if (row.status === 'Resolved') formattedStats.resolved = row.count;
    });

    res.json(formattedStats);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route    GET api/tickets
// @desc     Get all user tickets
// @access   Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const tickets = await db.all(
      'SELECT * FROM tickets WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json(tickets);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route    GET api/tickets/:id
// @desc     Get ticket by ID
// @access   Private
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const ticket = await db.get(
      'SELECT * FROM tickets WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    if (!ticket) {
      return res.status(404).json({ msg: 'Ticket not found' });
    }

    res.json(ticket);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route    POST api/tickets
// @desc     Create a ticket
// @access   Private
router.post('/', authMiddleware, async (req, res) => {
  const { title, description, category, urgency } = req.body;

  if (!title) {
    return res.status(400).json({ msg: 'Title is required' });
  }

  // Set default category and urgency if invalid/empty
  const validCategories = ['Hardware', 'Software', 'Network', 'Access', 'Other'];
  const finalCategory = validCategories.includes(category) ? category : 'Other';

  const validUrgencies = ['Low', 'Medium', 'High', 'Critical'];
  const finalUrgency = validUrgencies.includes(urgency) ? urgency : 'Low';

  try {
    const result = await db.run(
      `INSERT INTO tickets (user_id, title, description, category, urgency, status) 
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [req.user.id, title, description || '', finalCategory, finalUrgency]
    );

    const newTicket = await db.get('SELECT * FROM tickets WHERE id = ?', [result.id]);
    res.json(newTicket);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route    PUT api/tickets/:id
// @desc     Update a ticket
// @access   Private
router.put('/:id', authMiddleware, async (req, res) => {
  const { title, description, category, urgency, status } = req.body;

  try {
    // Check ticket ownership
    let ticket = await db.get('SELECT * FROM tickets WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!ticket) {
      return res.status(404).json({ msg: 'Ticket not found' });
    }

    // Build update fields dynamically or fallback to existing
    const updatedTitle = title !== undefined ? title : ticket.title;
    const updatedDesc = description !== undefined ? description : ticket.description;
    const updatedCat = category !== undefined ? category : ticket.category;
    const updatedUrgency = urgency !== undefined ? urgency : ticket.urgency;
    const updatedStatus = status !== undefined ? status : ticket.status;

    await db.run(
      `UPDATE tickets 
       SET title = ?, description = ?, category = ?, urgency = ?, status = ?, updated_at = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [updatedTitle, updatedDesc, updatedCat, updatedUrgency, updatedStatus, req.params.id]
    );

    const updatedTicket = await db.get('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    res.json(updatedTicket);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route    DELETE api/tickets/:id
// @desc     Delete a ticket
// @access   Private
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const ticket = await db.get('SELECT * FROM tickets WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!ticket) {
      return res.status(404).json({ msg: 'Ticket not found' });
    }

    await db.run('DELETE FROM tickets WHERE id = ?', [req.params.id]);
    res.json({ msg: 'Ticket removed' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
