const Book = require('../models/Book');

exports.createBook = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Image is required' });
  }
  const bookObject = JSON.parse(req.body.book);
  delete bookObject._id;
  delete bookObject.userId;

  let ratings = [];
  let averageRating = 0;
  if (bookObject.ratings && bookObject.ratings.length > 0) {
    const grade = bookObject.ratings[0].grade;
    if (typeof grade === 'number' && grade >= 0 && grade <= 5) {
      ratings = [{ userId: req.auth.userId, grade: grade }];
      averageRating = grade;
    }
  }

  const book = new Book({
    ...bookObject,
    userId: req.auth.userId,
    imageUrl: `${req.protocol}://${req.get('host')}/images/${req.file.filename}`,
    ratings: ratings,
    averageRating: averageRating,
  });

  book.save()
    .then(() => res.status(201).json({ message: 'Livre enregistré !' }))
    .catch((error) => res.status(400).json({ error }));
};

exports.getAllBooks = (req, res, next) => {
  Book.find()
    .then((books) => res.status(200).json(books))
    .catch((error) => res.status(400).json({ error }));
};

exports.getOneBook = (req, res, next) => {
  Book.findOne({ _id: req.params.id })
    .then((book) => res.status(200).json(book))
    .catch((error) => res.status(404).json({ error }));
};

exports.getBestRating = (req, res, next) => {
  Book.find().sort({ averageRating: -1 }).limit(3)
    .then((books) => res.status(200).json(books))
    .catch((error) => res.status(400).json({ error }));
};

const fs = require('fs');
const path = require('path');

const imagesDir = path.join(__dirname, '..', 'images');

const removeImageFile = (filename) => {
  if (filename) {
    fs.unlink(path.join(imagesDir, filename), () => {});
  }
};

exports.modifyBook = (req, res, next) => {
  const bookObject = req.file
    ? {
        ...JSON.parse(req.body.book),
        imageUrl: `${req.protocol}://${req.get('host')}/images/${req.file.filename}`,
      }
    : { ...req.body };

  delete bookObject._id;
  delete bookObject.userId;
  delete bookObject.ratings;
  delete bookObject.averageRating;

  Book.findOne({ _id: req.params.id })
    .then((book) => {
      if (!book) {
        removeImageFile(req.file && req.file.filename);
        return res.status(404).json({ message: 'Book not found' });
      }
      if (book.userId !== req.auth.userId) {
        removeImageFile(req.file && req.file.filename);
        return res.status(403).json({ message: 'unauthorized request' });
      }
      const oldFilename = book.imageUrl.split('/images/')[1];
      Book.updateOne({ _id: req.params.id }, { ...bookObject, _id: req.params.id })
        .then(() => {
          if (req.file) {
            removeImageFile(oldFilename);
          }
          res.status(200).json({ message: 'Livre modifié !' });
        })
        .catch((error) => res.status(400).json({ error }));
    })
    .catch((error) => res.status(400).json({ error }));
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
      Book.deleteOne({ _id: req.params.id })
        .then(() => {
          removeImageFile(filename);
          res.status(200).json({ message: 'Livre supprimé !' });
        })
        .catch((error) => res.status(400).json({ error }));
    })
    .catch((error) => res.status(400).json({ error }));
};

exports.rateBook = (req, res, next) => {
  const rating = req.body.rating;

  if (req.body.userId !== req.auth.userId) {
    return res.status(403).json({ message: 'unauthorized request' });
  }
  if (typeof rating !== 'number' || rating < 0 || rating > 5) {
    return res.status(400).json({ message: 'Rating must be a number between 0 and 5' });
  }

  Book.findOne({ _id: req.params.id })
    .then((book) => {
      if (!book) {
        return res.status(404).json({ message: 'Book not found' });
      }
      if (book.ratings.some((r) => r.userId === req.auth.userId)) {
        return res.status(400).json({ message: 'You have already rated this book' });
      }
      book.ratings.push({ userId: req.auth.userId, grade: rating });
      const total = book.ratings.reduce((sum, r) => sum + r.grade, 0);
      book.averageRating = Math.round((total / book.ratings.length) * 100) / 100;
      book.save()
        .then((savedBook) => res.status(200).json(savedBook))
        .catch((error) => res.status(400).json({ error }));
    })
    .catch((error) => res.status(400).json({ error }));
};
