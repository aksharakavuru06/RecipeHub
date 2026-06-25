const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dotenv = require("dotenv");
const dns = require("dns");

// Load Environment Variables
dotenv.config();

// DNS Resolution Fixes for Node.js and MongoDB Atlas
// 1. Force resolving IPv4 addresses first to avoid dual-stack lookup issues.
dns.setDefaultResultOrder("ipv4first");

// 2. Programmatically configure Node's DNS resolver to use Google DNS (8.8.8.8) and Cloudflare DNS (1.1.1.1)
// This bypasses local ISP/router DNS limitations (such as Jio/Reliance router bugs) that fail to resolve SRV records.
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
  console.log("DNS: Configured Google (8.8.8.8) and Cloudflare (1.1.1.1) DNS servers.");
} catch (dnsErr) {
  console.warn("DNS Warning: Failed to set public DNS servers, falling back to system defaults:", dnsErr.message);
}

const recipeRoutes = require("./routes/recipeRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for frontend integration
app.use(cors());

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files in uploads folder (optional helper)
const path = require("path");
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// ===== Serve Frontend from Express =====
// This allows opening the app at http://localhost:5000 instead of file://
// and avoids all browser CORS restrictions with fetch() requests.
const frontendPath = path.join(__dirname, "../frontend");
app.use(express.static(frontendPath));

// Mount API Routes FIRST (before the wildcard fallback)
app.use("/", recipeRoutes);

// Fallback: Serve index.html for any unknown routes (SPA support)
app.get("*", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

// Start the Express HTTP server immediately
app.listen(PORT, () => {
  console.log(`SUCCESS: Server running on http://localhost:${PORT}`);
});

// Connect to MongoDB Atlas asynchronously in the background
console.log("Connecting to MongoDB Atlas...");
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("SUCCESS: Connected to MongoDB Atlas.");
  })
  .catch((err) => {
    console.error("CRITICAL ERROR: Failed to connect to MongoDB Atlas on startup.");
    console.error(err);
  });
