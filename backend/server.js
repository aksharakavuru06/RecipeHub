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

// Health Check Endpoint (also pings MongoDB to prevent Atlas inactivity pause)
app.get("/health", async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    // Wait for the in-progress or new connection attempt (handles Render cold starts)
    await connectToDatabase();
  }

  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      status: "degraded",
      db: "disconnected"
    });
  }

  try {
    await mongoose.connection.db.admin().ping();
    return res.status(200).json({
      status: "ok",
      db: "connected"
    });
  } catch (err) {
    console.error("Health check MongoDB ping failed:", err.message);
    scheduleReconnect(5000);
    return res.status(503).json({
      status: "degraded",
      db: "error",
      error: err.message
    });
  }
});

// Fallback: Serve index.html for any unknown routes (SPA support)
app.get("*", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

// Start the Express HTTP server immediately
app.listen(PORT, () => {
  console.log(`SUCCESS: Server running on http://localhost:${PORT}`);
});

// Resilient MongoDB Atlas connection with automatic retry
let connectPromise = null;
let retryTimer = null;
let retryDelayMs = 5000;
const MAX_RETRY_DELAY_MS = 60000;

function scheduleReconnect(delayMs) {
  if (retryTimer || connectPromise || mongoose.connection.readyState === 1) return;
  const wait = typeof delayMs === "number" ? delayMs : retryDelayMs;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    connectToDatabase();
  }, wait);
}

function connectToDatabase() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (connectPromise) return connectPromise;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (!process.env.MONGO_URI) {
    console.error("CRITICAL ERROR: MONGO_URI environment variable is not set.");
    return Promise.resolve();
  }

  console.log("Connecting to MongoDB Atlas...");
  connectPromise = mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000
  })
    .then(() => {
      retryDelayMs = 5000;
      console.log("SUCCESS: Connected to MongoDB Atlas.");
    })
    .catch((err) => {
      console.error(`MongoDB connection failed: ${err.message}. Retrying in ${retryDelayMs / 1000}s...`);
      const nextDelay = retryDelayMs;
      retryDelayMs = Math.min(retryDelayMs * 2, MAX_RETRY_DELAY_MS);
      connectPromise = null;
      scheduleReconnect(nextDelay);
    })
    .finally(() => {
      connectPromise = null;
    });

  return connectPromise;
}

mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected. Scheduling reconnect...");
  scheduleReconnect(5000);
});

mongoose.connection.on("error", (err) => {
  console.error("MongoDB connection error:", err.message);
});

// Initial connection attempt
connectToDatabase();
