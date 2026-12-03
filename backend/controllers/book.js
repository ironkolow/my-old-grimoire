const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Book = require('../models/Book');

const imagesDir = path.join(__dirname, '..', 'images');

// path.basename empêche de sortir du dossier images
const removeImageFile = (filename) => {
  if (filename) {
    fs.unlink(path.join(imagesDir, path.basename(filename)), () => {});
  }
};

const removeUploadedFile = (req) => removeImageFile(req.file && req.file.filename);

const buildImageUrl = (req) => `${req.protocol}://${req.get('host')}/images/${req.file.filename}`;

// Retourne l'objet livre envoyé en texte, ou null s'il est invalide
const parseBook = (value) => {
  try {
    const book = JSON.parse(value);
    return book && typeof book === 'object' && !Array.isArray(book) ? book : null;
  } catch (error) {
    return null;
  }
};

// Seuls ces champs peuvent être choisis par l'utilisateur
const pickBookFields = (source) => {
  const fields = {};
  ['title', 'author', 'year', 'genre'].forEach((key) => {
    if (source[key] !== undefined) {
      fields[key] = source[key];
    }
  });
  return fields;
};

const isValidGrade = (grade) => typeof grade === 'number' && grade >= 0 && grade <= 5;

exports.createBook = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Image is required' });
  }
  const bookObject = parseBook(req.body.book);
  if (!bookObject) {
    removeUploadedFile(req);
    return res.status(400).json({ message: 'Invalid book data' });
  }

  const grade = bookObject.ratings?.[0]?.grade;
  const ratings = isValidGrade(grade) ? [{ userId: req.auth.userId, grade }] : [];

  const book = new Book({
    ...pickBookFields(bookObject),
    userId: req.auth.userId,
    imageUrl: buildImageUrl(req),
    ratings,
    averageRating: ratings.length ? grade : 0,
  });

  book.save()
    .then(() => res.status(201).json({ message: 'Livre enregistré !' }))
    .catch((error) => {
      removeUploadedFile(req);
      res.status(400).json({ error });
    });
};

exports.getAllBooks = (req, res, next) => {
  Book.find()
    .then((books) => res.status(200).json(books))
    .catch((error) => res.status(400).json({ error }));
};

exports.getOneBook = (req, res, next) => {
  Book.findOne({ _id: req.params.id })
    .then((book) => {
      if (!book) {
        return res.status(404).json({ message: 'Book not found' });
      }
      res.status(200).json(book);
    })
    .catch((error) => res.status(404).json({ error }));
};

exports.getBestRating = (req, res, next) => {
  Book.find().sort({ averageRating: -1 }).limit(3)
    .then((books) => res.status(200).json(books))
    .catch((error) => res.status(400).json({ error }));
};

exports.modifyBook = (req, res, next) => {
  // Avec une image, le livre arrive en texte dans le champ "book", sinon en JSON
  const isMultipart = req.file || req.body?.book !== undefined;
  const bookObject = isMultipart ? parseBook(req.body.book) : req.body || {};
  if (!bookObject) {
    removeUploadedFile(req);
    return res.status(400).json({ message: 'Invalid book data' });
  }

  const fail = (error) => {
    removeUploadedFile(req);
    res.status(400).json({ error });
  };

  Book.findOne({ _id: req.params.id })
    .then((book) => {
      if (!book) {
        removeUploadedFile(req);
        return res.status(404).json({ message: 'Book not found' });
      }
      if (book.userId !== req.auth.userId) {
        removeUploadedFile(req);
        return res.status(403).json({ message: 'unauthorized request' });
      }
      const oldFilename = book.imageUrl.split('/images/')[1];
      book.set(pickBookFields(bookObject));
      if (req.file) {
        book.imageUrl = buildImageUrl(req);
      }
      // save() applique la validation du schéma
      return book.save().then(() => {
        if (req.file) {
          removeImageFile(oldFilename);
        }
        res.status(200).json({ message: 'Livre modifié !' });
      });
    })
    .catch(fail);
};

exports.deleteBook = (req, res, next) => {
  Book.findOne({ _id: req.params.id })
    .then((book) => {
      if (!book) {
        return res.status(404).json({ message: 'Book not found' });
      }
      if (book.userId !== req.auth.userId) {
        return res.status(403).json({ message: 'unauthorized request' });
      }
      const filename = book.imageUrl.split('/images/')[1];
      return Book.deleteOne({ _id: req.params.id }).then(() => {
        removeImageFile(filename);
        res.status(200).json({ message: 'Livre supprimé !' });
      });
    })
    .catch((error) => res.status(400).json({ error }));
};

exports.rateBook = (req, res, next) => {
  const { userId, rating } = req.body || {};

  if (!isValidGrade(rating)) {
    return res.status(400).json({ message: 'Rating must be a number between 0 and 5' });
  }
  if (userId !== req.auth.userId) {
    return res.status(403).json({ message: 'unauthorized request' });
  }

  const newRating = { _id: new mongoose.Types.ObjectId(), userId: req.auth.userId, grade: rating };

  // Une seule opération atomique : la note n'est ajoutée que si l'utilisateur
  // n'a pas encore noté ce livre, même si plusieurs requêtes arrivent en même temps
  Book.findOneAndUpdate(
    { _id: req.params.id, 'ratings.userId': { $ne: req.auth.userId } },
    [
      { $set: { ratings: { $concatArrays: ['$ratings', [newRating]] } } },
      { $set: { averageRating: { $round: [{ $avg: '$ratings.grade' }, 2] } } },
    ],
    { returnDocument: 'after', updatePipeline: true },
  )
    .then((book) => {
      if (book) {
        return res.status(200).json(book);
      }
      return Book.exists({ _id: req.params.id }).then((found) => {
        if (!found) {
          return res.status(404).json({ message: 'Book not found' });
        }
        res.status(400).json({ message: 'You have already rated this book' });
      });
    })
    .catch((error) => res.status(400).json({ error }));
};
