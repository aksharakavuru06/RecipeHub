const mongoose = require("mongoose");

const recipeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  author: {
    type: String,
    required: true
  },
  authorBio: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true,
    enum: ["Breakfast", "Desserts", "Juices", "Meals"]
  },
  image: {
    type: String,
    required: true
  },
  video: {
    type: String, // Cloudinary secure URL
    default: ""
  },
  ingredients: {
    type: String,
    required: true
  },
  steps: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Recipe", recipeSchema);
