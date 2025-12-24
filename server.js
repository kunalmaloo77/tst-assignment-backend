import express from "express";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import complaintRoutes from "./routes/complaint.js";
import { startComplaintAutoRejectionJob } from "./utils/cronJobs.js";
import { verifyEmailConfig } from "./utils/emailService.js";
import cors from "cors";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: "http://localhost:3000", // Adjust as needed for your client URL
    credentials: true,
  })
);

mongoose.connect(
  process.env.MONGODB_URI || "mongodb://localhost:27017/credeit_management"
);

// Verify email configuration on startup
verifyEmailConfig();

// Start cron job for auto-rejecting complaints after 72 hours
startComplaintAutoRejectionJob();

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({ message: "Server is running" });
});

app.listen(8080, () => {
  console.log("Server is running on port 8080");
});
