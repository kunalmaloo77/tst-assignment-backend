import express from "express";
import Complaint from "../models/complaint.js";
import { verifyToken, authorize } from "../middleware/auth.js";
import { sendComplaintEmail } from "../utils/emailService.js";
import { checkAndRejectOverdueComplaints } from "../utils/cronJobs.js";

const router = express.Router();

/**
 * @route   POST /api/complaints
 * @desc    Create a new complaint (Supplier only)
 * @access  Private (Supplier)
 */
router.post("/", verifyToken, authorize("supplier"), async (req, res) => {
  try {
    const {
      title,
      description,
      amountDisputed,
      targetCompanyEmail,
      targetCompany,
    } = req.body;

    // Validate required fields
    if (!title || !description || !targetCompanyEmail || !targetCompany) {
      return res.status(400).json({
        message:
          "Title, description, target company email, and target company are required",
      });
    }

    // Create complaint
    const complaint = new Complaint({
      title,
      description,
      amountDisputed,
      targetCompanyEmail,
      targetCompany,
      createdBy: req.user.id,
    });

    await complaint.save();

    // Send email to target company
    try {
      await sendComplaintEmail(complaint);
      complaint.emailSent = true;
      await complaint.save();
    } catch (emailError) {
      console.error("Error sending email:", emailError);
      // Don't fail the request if email fails
    }

    // Populate createdBy field with user details
    await complaint.populate("createdBy", "name email companyName");

    res.status(201).json({
      message: "Complaint created successfully",
      complaint,
    });
  } catch (error) {
    console.error("Error creating complaint:", error);
    res
      .status(500)
      .json({ message: "Error creating complaint", error: error.message });
  }
});

/**
 * @route   GET /api/complaints/supplier
 * @desc    Get all complaints (authenticated supplier can see their own complaints)
 * @access  Private (Supplier)
 */
router.get(
  "/supplier",
  verifyToken,
  authorize("supplier"),
  async (req, res) => {
    try {
      const { status } = req.query;

      let filter = {
        createdBy: req.user.id,
        ...(status && { status }),
      };

      const complaints = await Complaint.find(filter)
        .populate("createdBy", "name email companyName role")
        .sort({ createdAt: -1 });

      res.status(200).json({
        count: complaints.length,
        complaints,
      });
    } catch (error) {
      console.error("Error fetching complaints:", error);
      res
        .status(500)
        .json({ message: "Error fetching complaints", error: error.message });
    }
  }
);

/**
 * @route   GET /api/complaints/all
 * @desc    Get all complaints (Admin and regular users can see all)
 * @access  Private (Admin, User)
 */
router.get(
  "/all",
  verifyToken,
  authorize("admin", "user"),
  async (req, res) => {
    try {
      const { status } = req.query;

      let filter = {};
      if (status) {
        filter.status = status;
      }

      const complaints = await Complaint.find(filter)
        .populate("createdBy", "name email companyName role")
        .sort({ createdAt: -1 });

      res.status(200).json({
        count: complaints.length,
        complaints,
      });
    } catch (error) {
      console.error("Error fetching complaints:", error);
      res
        .status(500)
        .json({ message: "Error fetching complaints", error: error.message });
    }
  }
);

/**
 * @route   GET /api/complaints/:id
 * @desc    Get a single complaint by ID
 * @access  Private (All roles)
 */
router.get("/:id", verifyToken, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id).populate(
      "createdBy",
      "name email companyName role"
    );

    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    res.status(200).json({ complaint });
  } catch (error) {
    console.error("Error fetching complaint:", error);
    res
      .status(500)
      .json({ message: "Error fetching complaint", error: error.message });
  }
});

/**
 * @route   PUT /api/complaints/:id
 * @desc    Update a complaint (Only creator supplier or admin)
 * @access  Private (Supplier who created, Admin)
 */
router.put("/:id", verifyToken, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    // Check authorization: Only the creator supplier or admin can edit
    const isCreator = complaint.createdBy.toString() === req.user.id;
    const isAdmin = req.user.role === "admin";

    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        message:
          "Access forbidden. Only the complaint creator or admin can edit this complaint",
      });
    }

    // Users with 'user' role cannot edit
    if (req.user.role === "user") {
      return res.status(403).json({
        message: "Users do not have permission to edit complaints",
      });
    }

    const {
      title,
      description,
      amountDisputed,
      targetCompanyEmail,
      targetCompany,
      status,
    } = req.body;

    // Update fields
    if (title) complaint.title = title;
    if (description) complaint.description = description;
    if (amountDisputed !== undefined) complaint.amountDisputed = amountDisputed;
    if (targetCompanyEmail) complaint.targetCompanyEmail = targetCompanyEmail;
    if (targetCompany) complaint.targetCompany = targetCompany;

    // Status update logic
    if (status) {
      // Check if the complaint is being resolved within 72 hours
      const hoursSinceCreation =
        (Date.now() - complaint.createdAt) / (1000 * 60 * 60);

      if (status === "Resolved") {
        if (hoursSinceCreation <= 72) {
          complaint.status = "Resolved";
          complaint.resolvedAt = Date.now();
        } else {
          return res.status(400).json({
            message:
              "Cannot resolve complaint after 72 hours. It should be marked as rejected.",
          });
        }
      } else if (status === "Rejected") {
        // Only admin can manually mark as rejected
        if (!isAdmin) {
          return res.status(403).json({
            message: "Only admin can manually mark complaint as rejected",
          });
        }
        complaint.status = "Rejected";
      } else if (status === "Pending") {
        complaint.status = "Pending";
      }
    }

    await complaint.save();
    await complaint.populate("createdBy", "name email companyName role");

    res.status(200).json({
      message: "Complaint updated successfully",
      complaint,
    });
  } catch (error) {
    console.error("Error updating complaint:", error);
    res
      .status(500)
      .json({ message: "Error updating complaint", error: error.message });
  }
});

/**
 * @route   DELETE /api/complaints/:id
 * @desc    Delete a complaint (Admin only)
 * @access  Private (Admin)
 */
router.delete("/:id", verifyToken, authorize("admin"), async (req, res) => {
  try {
    const complaint = await Complaint.findByIdAndDelete(req.params.id);

    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    res.status(200).json({ message: "Complaint deleted successfully" });
  } catch (error) {
    console.error("Error deleting complaint:", error);
    res
      .status(500)
      .json({ message: "Error deleting complaint", error: error.message });
  }
});

/**
 * @route   PATCH /api/complaints/:id/resolve
 * @desc    Mark complaint as resolved (Only creator supplier or admin, within 72 hours)
 * @access  Private (Supplier who created, Admin)
 */
router.patch("/:id/resolve", verifyToken, async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id);

    if (!complaint) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    // Check authorization
    const isCreator =
      complaint.createdBy.toString() === req.user.id &&
      req.user.role === "supplier";
    const isAdmin = req.user.role === "admin";

    if (!isCreator && !isAdmin) {
      return res.status(403).json({
        message:
          "Only the complaint creator or admin can resolve this complaint",
      });
    }

    // Check if within 72 hours
    const hoursSinceCreation =
      (Date.now() - complaint.createdAt) / (1000 * 60 * 60);

    if (hoursSinceCreation > 72) {
      return res.status(400).json({
        message:
          "Cannot resolve complaint after 72 hours. It has been automatically rejected.",
      });
    }

    complaint.status = "Resolved";
    complaint.resolvedAt = Date.now();
    await complaint.save();
    await complaint.populate("createdBy", "name email companyName role");

    res.status(200).json({
      message: "Complaint marked as resolved",
      complaint,
    });
  } catch (error) {
    console.error("Error resolving complaint:", error);
    res
      .status(500)
      .json({ message: "Error resolving complaint", error: error.message });
  }
});

router.get("/test/overdue-rejection", async (req, res) => {
  try {
    const result = await checkAndRejectOverdueComplaints();
    res.status(200).json(result);
  } catch (error) {
    console.error("Error in manual overdue rejection:", error);
    res.status(500).json({
      message: "Error in manual overdue rejection",
      error: error.message,
    });
  }
});

export default router;
