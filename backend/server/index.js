const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dns = require("dns").promises;
require("dotenv").config();

// ✅ Correct model paths
const Donation = require("../models/Donation");
const Contact = require("../models/Contact");

const app = express();

// ✅ Middleware
app.use(cors());
app.use(express.json());

// ✅ MongoDB connection helpers
async function resolveMongoUri(uri) {
  if (!uri?.startsWith("mongodb+srv://")) return uri;

  const parsed = new URL(uri);
  const host = parsed.hostname;
  const resolver = new dns.Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);

  const srvRecords = await resolver.resolveSrv(`_mongodb._tcp.${host}`);
  const hosts = srvRecords.map((record) => `${record.name}:${record.port}`).join(",");
  const dbName = parsed.pathname === "/" ? "" : parsed.pathname;

  const params = new URLSearchParams(parsed.searchParams);
  if (!params.has("tls") && !params.has("ssl")) params.set("tls", "true");
  if (!params.has("retryWrites")) params.set("retryWrites", "true");
  if (!params.has("w")) params.set("w", "majority");

  const auth = parsed.username
    ? `${encodeURIComponent(parsed.username)}${parsed.password ? `:${encodeURIComponent(parsed.password)}` : ""}@`
    : "";
  const search = params.toString();

  return `mongodb://${auth}${hosts}${dbName}${search ? `?${search}` : ""}`;
}

async function connectMongo() {
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error("MONGO_URI is not defined in .env");

  const resolvedUri = await resolveMongoUri(uri);
  return mongoose.connect(resolvedUri, {
    serverSelectionTimeoutMS: 10000,
  });
}

connectMongo()
  .then(() => console.log("✅ Connected to MongoDB Atlas"))
  .catch((err) =>
    console.error("❌ MongoDB connection error:", err)
  );

// ✅ Test route (IMPORTANT)
app.get("/", (req, res) => {
  res.send("NGO Backend is running 🚀");
});

// ================== DONATION ROUTE ==================
app.post("/api/donations", async (req, res) => {
  try {
    const { name, phone, date, location, donationType, amount } = req.body;

    if (!name?.trim())
      return res.status(400).json({ error: "Name is required" });

    if (!phone || !/^\d{10}$/.test(phone))
      return res
        .status(400)
        .json({ error: "Valid 10-digit phone number is required" });

    if (!date)
      return res.status(400).json({ error: "Date is required" });

    if (!location?.trim())
      return res.status(400).json({ error: "Location is required" });

    if (!donationType)
      return res
        .status(400)
        .json({ error: "Donation type is required" });

    if (donationType === "money" && (!amount || amount <= 0))
      return res
        .status(400)
        .json({ error: "Valid donation amount is required" });

    const donation = new Donation({
      name,
      phone,
      date,
      location,
      donationType,
      amount: donationType === "money" ? amount : undefined,
    });

    await donation.save();
    res.status(201).json({ message: "Donation submitted successfully" });
  } catch (error) {
    console.error("❌ Error saving donation:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// ================== CONTACT ROUTE ==================
app.post("/api/contacts", async (req, res) => {
  try {
    const { name, email, message } = req.body;

    if (!name?.trim())
      return res.status(400).json({ error: "Name is required" });

    if (!email || !/^[\w.-]+@([\w-]+\.)+[\w-]{2,4}$/.test(email))
      return res
        .status(400)
        .json({ error: "Valid email address is required" });

    if (!message?.trim())
      return res.status(400).json({ error: "Message is required" });

    const contact = new Contact({ name, email, message });
    await contact.save();

    res
      .status(201)
      .json({ message: "Contact form submitted successfully" });
  } catch (error) {
    console.error("❌ Error saving contact:", error);
    res.status(500).json({ error: "Server error" });
  }
});

// ✅ Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);
