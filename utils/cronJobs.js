import cron from "node-cron";
import Complaint from "../models/complaint.js";

/**
 * Scheduled job to check and reject complaints that are pending for more than 72 hours
 * Runs every hour
 */
export const startComplaintAutoRejectionJob = () => {
  // Run every hour (at minute 0)
  cron.schedule("0 * * * *", async () => {
    try {
      console.log("Running complaint auto-rejection job...");

      // Find all pending complaints
      const pendingComplaints = await Complaint.find({ status: "Pending" });

      const now = Date.now();
      const seventyTwoHoursInMs = 72 * 60 * 60 * 1000; // 72 hours in milliseconds

      let rejectedCount = 0;

      for (const complaint of pendingComplaints) {
        const timeSinceCreation = now - complaint.createdAt.getTime();

        // If more than 72 hours have passed, mark as rejected
        if (timeSinceCreation > seventyTwoHoursInMs) {
          complaint.status = "Rejected";
          await complaint.save();
          rejectedCount++;

          console.log(
            `Complaint ${complaint._id} auto-rejected after 72 hours`
          );
        }
      }

      if (rejectedCount > 0) {
        console.log(
          `Auto-rejected ${rejectedCount} complaint(s) that exceeded 72 hours`
        );
      } else {
        console.log("No complaints to auto-reject");
      }
    } catch (error) {
      console.error("Error in complaint auto-rejection job:", error);
    }
  });

  console.log("Complaint auto-rejection job scheduled (runs every hour)");
};

/**
 * Manual function to check and reject overdue complaints
 * Can be called manually or used in testing
 */
export const checkAndRejectOverdueComplaints = async () => {
  try {
    const pendingComplaints = await Complaint.find({ status: "Pending" });
    const now = Date.now();
    const seventyTwoHoursInMs = 72 * 60 * 60 * 1000;
    // const seventyTwoHoursInMs = 1000; // For testing: 1 second

    let rejectedCount = 0;

    for (const complaint of pendingComplaints) {
      const timeSinceCreation = now - complaint.createdAt.getTime();

      if (timeSinceCreation > seventyTwoHoursInMs) {
        complaint.status = "Rejected";
        await complaint.save();
        rejectedCount++;
      }
    }

    return {
      success: true,
      rejectedCount,
      message: `Checked and rejected ${rejectedCount} overdue complaint(s)`,
    };
  } catch (error) {
    console.error("Error checking overdue complaints:", error);
    return {
      success: false,
      error: error.message,
    };
  }
};
