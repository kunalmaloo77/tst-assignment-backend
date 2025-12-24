import nodemailer from "nodemailer";

/**
 * Configure email transporter
 * You should set these environment variables in production:
 * - EMAIL_USER (your email)
 * - EMAIL_PASS (your email password or app password)
 */
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER || "kunnalmaloo@gmail.com",
    pass: process.env.EMAIL_PASS || "zdjdkrcjgxwyqobk",
  },
});

/**
 * Send complaint notification email to target company
 * @param {Object} complaint - The complaint object
 */
export const sendComplaintEmail = async (complaint) => {
  try {
    const mailOptions = {
      from: process.env.EMAIL_USER || "kunnalmaloo@gmail.com",
      to: complaint.targetCompanyEmail,
      subject: `New Complaint: ${complaint.title}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">New Complaint Received</h2>
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 5px; margin: 20px 0;">
            <h3 style="color: #666; margin-top: 0;">${complaint.title}</h3>
            <p><strong>Target Company:</strong> ${complaint.targetCompany}</p>
            <p><strong>Description:</strong></p>
            <p style="white-space: pre-wrap;">${complaint.description}</p>
            ${
              complaint.amountDisputed
                ? `<p><strong>Amount Disputed:</strong> $${complaint.amountDisputed}</p>`
                : ""
            }
            <p><strong>Status:</strong> ${complaint.status}</p>
            <p><strong>Created At:</strong> ${new Date(
              complaint.createdAt
            ).toLocaleString()}</p>
          </div>
          <div style="background-color: #fff3cd; padding: 15px; border-left: 4px solid #ffc107; margin: 20px 0;">
            <p style="margin: 0; color: #856404;">
              <strong>⚠️ Important:</strong> This complaint must be resolved within 72 hours. 
              After this period, it will be automatically marked as rejected.
            </p>
          </div>
          <p style="color: #666; font-size: 14px;">
            Please take appropriate action to resolve this complaint promptly.
          </p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent successfully:", info.messageId);
    return info;
  } catch (error) {
    console.error("Error sending email:", error);
    throw error;
  }
};

/**
 * Verify email transporter configuration
 */
export const verifyEmailConfig = async () => {
  try {
    await transporter.verify();
    console.log("Email server is ready to send messages");
    return true;
  } catch (error) {
    console.error("Email server configuration error:", error);
    return false;
  }
};
