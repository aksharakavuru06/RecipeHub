const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const recipeController = require("../controllers/recipeController");

// Ensure uploads directory exists at project root level
const uploadPath = path.join(__dirname, "../../uploads");
if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

// Configure Multer storage to retain extension and avoid naming collisions
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  }
});

// Configure file limits (up to 100MB for video files, 10MB for images)
const upload = multer({
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 }
});

// Separate multer instance for images (10MB max)
const uploadImage = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    if (ext && mime) return cb(null, true);
    cb(new Error("Only image files (jpeg, jpg, png, gif, webp) are allowed!"));
  }
});

// REST Endpoint Routing
router.get("/recipes", recipeController.getAllRecipes);
router.post("/addRecipe", recipeController.addRecipe);
router.post("/uploadVideo", upload.single("video"), recipeController.uploadVideo);
router.post("/uploadImage", uploadImage.single("image"), recipeController.uploadImage);
router.put("/recipe/:id", recipeController.updateRecipe);
router.delete("/recipe/:id", recipeController.deleteRecipe);

module.exports = router;
