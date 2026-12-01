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
