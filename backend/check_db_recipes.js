const mongoose = require("mongoose");
require("dotenv").config();
const Recipe = require("./models/Recipe");

mongoose.connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("Connected to MongoDB Atlas.");
    const count = await Recipe.countDocuments();
    console.log(`Total recipes in database: ${count}`);
    const recipes = await Recipe.find().limit(5);
    console.log("Latest 5 recipes:", JSON.stringify(recipes, null, 2));
    await mongoose.disconnect();
  })
  .catch(err => {
    console.error("Failed to connect:", err);
  });
