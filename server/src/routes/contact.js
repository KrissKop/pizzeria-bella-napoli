const express = require('express');
const prisma = require('../db/client');
const { requireFields, isValidEmail } = require('../utils/validate');

const router = express.Router();

router.post('/', async (req, res, next) => {
  try {
    requireFields(req.body, ['name', 'email', 'message']);
    if (!isValidEmail(req.body.email)) {
      const err = new Error('Email invalide');
      err.status = 400;
      throw err;
    }
    const message = await prisma.contactMessage.create({
      data: { name: req.body.name, email: req.body.email, message: req.body.message },
    });
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
