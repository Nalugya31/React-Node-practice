const express = require("express");
const router = express.Router();
const multer = require("multer"); // Only one import
const path = require("path");
const fs = require("fs");
const Book = require("../models/Book");

// Ensure uploads folder exists
const uploadFolder = path.join(__dirname, "..", "Uploads");
if (!fs.existsSync(uploadFolder)) {
  fs.mkdirSync(uploadFolder);
  console.log("Created uploads folder:", uploadFolder);
}

// Multer storage config
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/"); // Relative to project root
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + path.extname(file.originalname);
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const fileTypes = /pdf|jpg|jpeg|png/;
    const extname = fileTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = fileTypes.test(file.mimetype);
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF, JPG, JPEG, and PNG files are allowed"));
    }
  },
}).single("file");

// POST /api/books/upload
router.post("/upload", (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      console.error("Multer error:", err.message);
      return res.status(400).json({ message: err.message });
    }

    const { title, author, description, genre, published_year } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded." });
    }

    const filePath = `/uploads/${req.file.filename}`;

    try {
      const newBook = new Book({
        title,
        author,
        description,
        genre,
        publishedYear: published_year,
        coverImage: filePath, // Store correct file path
      });

      await newBook.save();
      console.log("Saved book:", JSON.stringify(newBook, null, 2)); // Debug log

      res.status(201).json({
        message: "Book uploaded successfully",
        data: {
          title,
          author,
          fileUrl: filePath,
        },
      });
    } catch (dbErr) {
      res.status(500).json({ message: "Error saving book", error: dbErr.message });
    }
  });
});

// GET /api/books - fetch all books
router.get("/", async (req, res) => {
  try {
    const books = await Book.find();
    console.log("Books from DB:", JSON.stringify(books, null, 2)); // Debug log
    res.json(books);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch books." });
  }
});

// GET /api/books/download/:filename
router.get("/download/:filename", (req, res) => {
  const filePath = path.join(__dirname, "..", "Uploads", req.params.filename);
  res.download(filePath, (err) => {
    if (err) {
      console.error("Download error:", err);
      res.status(404).json({ message: "File not found" });
    }
  });
});

module.exports = router;