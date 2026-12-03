const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Comparaison qui ignore la casse
const IGNORE_CASE = { locale: 'en', strength: 2 };
const BAD_CREDENTIALS = 'Paire identifiant/mot de passe incorrecte';

const hasCredentials = ({ email, password } = {}) =>
  typeof email === 'string' && typeof password === 'string' && password.length > 0;

exports.signup = (req, res, next) => {
  if (!hasCredentials(req.body) || !EMAIL_FORMAT.test(req.body.email.trim())) {
    return res.status(400).json({ message: 'A valid email and a password are required' });
  }
  const email = req.body.email.trim().toLowerCase();

  User.exists({ email }).collation(IGNORE_CASE)
    .then((existing) => {
      if (existing) {
        return res.status(400).json({ message: 'This email is already used' });
      }
      return bcrypt.hash(req.body.password, 10).then((hash) =>
        new User({ email, password: hash }).save()
          .then(() => res.status(201).json({ message: 'Utilisateur créé !' }))
          .catch((error) => res.status(400).json({ error })));
    })
    .catch((error) => res.status(500).json({ error }));
};

exports.login = (req, res, next) => {
  if (!hasCredentials(req.body)) {
    return res.status(401).json({ message: BAD_CREDENTIALS });
  }
  const email = req.body.email.trim();

  // Adresse exacte d'abord, puis sans tenir compte de la casse
  User.findOne({ email })
    .then((user) => user || User.findOne({ email }).collation(IGNORE_CASE))
    .then((user) => {
      if (!user) {
        return res.status(401).json({ message: BAD_CREDENTIALS });
      }
      return bcrypt.compare(req.body.password, user.password).then((valid) => {
        if (!valid) {
          return res.status(401).json({ message: BAD_CREDENTIALS });
        }
        res.status(200).json({
          userId: user._id,
          token: jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '24h' }),
        });
      });
    })
    .catch((error) => res.status(500).json({ error }));
};
