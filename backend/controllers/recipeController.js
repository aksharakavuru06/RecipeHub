const mongoose = require("mongoose");
const Recipe = require("../models/Recipe");
const cloudinary = require("../config/cloudinary");
const fs = require("fs");
const fallbackRecipes = require("../data/fallbackRecipes.json");

function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

function sendDbUnavailable(res) {
  return res.status(503).json({
    error: "Database is temporarily unavailable. Please try again in a moment."
  });
}

// GET /recipes - Fetch all recipes (with fallback snapshot if MongoDB is temporarily unavailable)
exports.getAllRecipes = async (req, res) => {
  if (!isDbConnected()) {
    console.warn("MongoDB unavailable in getAllRecipes; serving fallback snapshot.");
    res.set("X-Data-Source", "fallback");
    return res.json(fallbackRecipes);
  }

  try {
    const recipes = await Recipe.find().sort({ createdAt: -1 });
    res.set("X-Data-Source", "mongodb");
    res.json(recipes);
  } catch (error) {
    console.error("Error in getAllRecipes, serving fallback snapshot:", error.message);
    res.set("X-Data-Source", "fallback");
    res.json(fallbackRecipes);
  }
};

// POST /addRecipe - Save a new recipe
exports.addRecipe = async (req, res) => {
  if (!isDbConnected()) {
    return sendDbUnavailable(res);
  }

  try {
    const { name, author, authorBio, category, image, video, ingredients, steps } = req.body;
    
    if (!name || !author || !authorBio || !category || !image || !ingredients || !steps) {
      return res.status(400).json({ error: "Missing required recipe fields." });
    }

    let finalImageUrl = image;
    // If it's a remote URL and not already a Cloudinary URL, upload it to Cloudinary
    if (image.startsWith("http") && !image.includes("res.cloudinary.com")) {
      try {
        console.log("Uploading remote image URL to Cloudinary:", image);
        const result = await cloudinary.uploader.upload(image, {
          folder: "recipe_hub_images",
          resource_type: "image"
        });
        finalImageUrl = result.secure_url;
        console.log("Remote image uploaded successfully to Cloudinary. URL:", finalImageUrl);
      } catch (uploadErr) {
        console.warn("Failed to upload remote image to Cloudinary, saving original URL:", uploadErr.message);
      }
    }

    const newRecipe = new Recipe({
      name,
      author,
      authorBio,
      category,
      image: finalImageUrl,
      video,
      ingredients,
      steps
    });

    await newRecipe.save();
    console.log("Recipe saved to MongoDB with ID:", newRecipe._id, "Video URL:", newRecipe.video);
    res.status(201).json({ message: "Recipe saved successfully!", recipe: newRecipe });
  } catch (error) {
    console.error("Error in addRecipe:", error);
    res.status(500).json({ error: "Failed to save recipe: " + error.message });
  }
};

// POST /uploadVideo - Upload video file to Cloudinary and clean up local file
exports.uploadVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No video file provided." });
    }

    console.log("Uploading file to Cloudinary (using chunked upload_large):", req.file.path);
    
    // Promisified wrapper for upload_large since it relies on callbacks in the SDK
    const uploadLargeFile = (filePath, options) => {
      return new Promise((resolve, reject) => {
        cloudinary.uploader.upload_large(filePath, options, (error, result) => {
          if (error) {
            return reject(error);
          }
          resolve(result);
        });
      });
    };

    const result = await uploadLargeFile(req.file.path, {
      resource_type: "video",
      folder: "recipe_hub_videos",
      chunk_size: 6000000 // 6MB chunks for stability
    });
    console.log("Cloudinary upload complete. Video URL:", result.secure_url);

    // Delete the temporary file from local storage
    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Failed to delete local temp file:", req.file.path, err);
      else console.log("Deleted local temp file:", req.file.path);
    });

    res.json({
      message: "Video uploaded successfully",
      videoUrl: result.secure_url
    });
  } catch (error) {
    console.error("Error in uploadVideo:", error);
    // Cleanup file in case of upload error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: "Failed to upload video to Cloudinary: " + error.message });
  }
};

// POST /uploadImage - Upload image file to Cloudinary and clean up local file
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image file provided." });
    }

    console.log("Uploading image to Cloudinary:", req.file.path);
    const result = await cloudinary.uploader.upload(req.file.path, {
      resource_type: "image",
      folder: "recipe_hub_images"
    });

    // Delete the temporary file from local storage
    fs.unlink(req.file.path, (err) => {
      if (err) console.error("Failed to delete local temp image:", req.file.path, err);
      else console.log("Deleted local temp image:", req.file.path);
    });

    console.log("Image uploaded to Cloudinary. URL:", result.secure_url);
    res.json({
      message: "Image uploaded successfully",
      imageUrl: result.secure_url
    });
  } catch (error) {
    console.error("Error in uploadImage:", error);
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: "Failed to upload image to Cloudinary: " + error.message });
  }
};

// PUT /recipe/:id - Update recipe details
exports.updateRecipe = async (req, res) => {
  if (!isDbConnected()) {
    return sendDbUnavailable(res);
  }

  try {
    const { id } = req.params;
    const { name, author, authorBio, category, image, video, ingredients, steps } = req.body;

    let finalImageUrl = image;
    if (image && image.startsWith("http") && !image.includes("res.cloudinary.com")) {
      try {
        console.log("Uploading remote image URL to Cloudinary on update:", image);
        const result = await cloudinary.uploader.upload(image, {
          folder: "recipe_hub_images",
          resource_type: "image"
        });
        finalImageUrl = result.secure_url;
        console.log("Remote image uploaded successfully to Cloudinary on update. URL:", finalImageUrl);
      } catch (uploadErr) {
        console.warn("Failed to upload remote image to Cloudinary on update, saving original URL:", uploadErr.message);
      }
    }

    const updatedRecipe = await Recipe.findByIdAndUpdate(
      id,
      { name, author, authorBio, category, image: finalImageUrl, video, ingredients, steps },
      { new: true, runValidators: true }
    );

    if (!updatedRecipe) {
      return res.status(404).json({ error: "Recipe not found." });
    }

    res.json({ message: "Recipe updated successfully!", recipe: updatedRecipe });
  } catch (error) {
    console.error("Error in updateRecipe:", error);
    res.status(500).json({ error: "Failed to update recipe: " + error.message });
  }
};

// DELETE /recipe/:id - Delete a recipe
exports.deleteRecipe = async (req, res) => {
  if (!isDbConnected()) {
    return sendDbUnavailable(res);
  }

  try {
    const { id } = req.params;
    const deletedRecipe = await Recipe.findByIdAndDelete(id);

    if (!deletedRecipe) {
      return res.status(404).json({ error: "Recipe not found." });
    }

    res.json({ message: "Recipe deleted successfully!" });
  } catch (error) {
    console.error("Error in deleteRecipe:", error);
    res.status(500).json({ error: "Failed to delete recipe: " + error.message });
  }
};
