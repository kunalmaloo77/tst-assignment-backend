# Complaint Management API Documentation

## Overview

This API provides comprehensive complaint management functionality with role-based access control, automatic email notifications, and auto-rejection after 72 hours.

## Features

- ✅ **Role-based Access Control**: Admin, Supplier, and User roles
- ✅ **Automatic Email Notifications**: Sends email to target company when complaint is created
- ✅ **Auto-rejection**: Complaints not resolved within 72 hours are automatically rejected
- ✅ **Granular Permissions**:
  - Suppliers: Can create and edit their own complaints
  - Admin: Can edit any complaint
  - Users: Read-only access

## API Endpoints

### Base URL

```
http://localhost:8080/api
```

### Authentication

All complaint endpoints require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

---

## Complaint Endpoints

### 1. Create Complaint

**POST** `/api/complaints`

**Access**: Supplier only

**Request Body**:

```json
{
  "title": "Payment Delay Issue",
  "description": "Payment for invoice #12345 is overdue by 30 days",
  "amountDisputed": 5000,
  "targetCompanyEmail": "support@targetcompany.com",
  "targetCompany": "Target Company Inc."
}
```

**Response** (201):

```json
{
  "message": "Complaint created successfully",
  "complaint": {
    "_id": "...",
    "title": "Payment Delay Issue",
    "description": "Payment for invoice #12345 is overdue by 30 days",
    "amountDisputed": 5000,
    "targetCompanyEmail": "support@targetcompany.com",
    "targetCompany": "Target Company Inc.",
    "status": "Pending",
    "createdBy": {
      "_id": "...",
      "name": "John Doe",
      "email": "john@supplier.com",
      "companyName": "Supplier Co."
    },
    "createdAt": "2025-12-24T10:00:00.000Z",
    "emailSent": true
  }
}
```

**Notes**:

- Automatically sends email to `targetCompanyEmail`
- Sets status to "Pending" by default
- Records creation timestamp for 72-hour tracking

---

### 2. Get All Complaints

**GET** `/api/complaints`

**Access**: All authenticated users

**Query Parameters**:

- `status` (optional): Filter by status (Pending, Resolved, Rejected)
- `createdBy` (optional): Filter by creator ID (admin/user only)

**Behavior**:

- **Suppliers**: By default, see only their own complaints
- **Admin & Users**: Can see all complaints

**Response** (200):

```json
{
  "count": 2,
  "complaints": [
    {
      "_id": "...",
      "title": "Payment Delay Issue",
      "description": "...",
      "status": "Pending",
      "createdBy": {
        "name": "John Doe",
        "email": "john@supplier.com"
      },
      "createdAt": "2025-12-24T10:00:00.000Z"
    }
  ]
}
```

---

### 3. Get All Complaints (Admin/User View)

**GET** `/api/complaints/all`

**Access**: Admin and User roles only

**Query Parameters**:

- `status` (optional): Filter by status

**Response**: Same as above, but always returns all complaints regardless of creator.

---

### 4. Get Single Complaint

**GET** `/api/complaints/:id`

**Access**: All authenticated users

**Response** (200):

```json
{
  "complaint": {
    "_id": "...",
    "title": "Payment Delay Issue",
    "description": "...",
    "status": "Pending",
    "createdBy": { ... },
    "createdAt": "2025-12-24T10:00:00.000Z"
  }
}
```

---

### 5. Update Complaint

**PUT** `/api/complaints/:id`

**Access**: Complaint creator (supplier) or Admin only

**Request Body** (all fields optional):

```json
{
  "title": "Updated Title",
  "description": "Updated description",
  "amountDisputed": 6000,
  "targetCompanyEmail": "newemail@company.com",
  "targetCompany": "Updated Company Name",
  "status": "Resolved"
}
```

**Status Update Rules**:

- **Resolved**: Can only be set within 72 hours of creation, by creator or admin
- **Rejected**: Can only be set by admin (or automatically after 72 hours)
- **Pending**: Can be set by creator or admin

**Response** (200):

```json
{
  "message": "Complaint updated successfully",
  "complaint": { ... }
}
```

**Error Responses**:

- **403**: If user is not creator or admin
- **403**: If user role is "user" (read-only)
- **400**: If trying to resolve after 72 hours

---

### 6. Mark Complaint as Resolved

**PATCH** `/api/complaints/:id/resolve`

**Access**: Complaint creator (supplier) or Admin only

**Conditions**:

- Must be within 72 hours of creation
- Only creator supplier or admin can resolve

**Response** (200):

```json
{
  "message": "Complaint marked as resolved",
  "complaint": {
    "_id": "...",
    "status": "Resolved",
    "resolvedAt": "2025-12-24T12:00:00.000Z",
    ...
  }
}
```

**Error Responses**:

- **403**: If not creator or admin
- **400**: If more than 72 hours have passed

---

### 7. Delete Complaint

**DELETE** `/api/complaints/:id`

**Access**: Admin only

**Response** (200):

```json
{
  "message": "Complaint deleted successfully"
}
```

---

## Role-Based Access Summary

| Action                    | Supplier (Creator) | Supplier (Other) | User | Admin |
| ------------------------- | ------------------ | ---------------- | ---- | ----- |
| Create Complaint          | ✅                 | ✅               | ❌   | ❌    |
| View Own Complaints       | ✅                 | ✅               | ❌   | ✅    |
| View All Complaints       | ❌                 | ❌               | ✅   | ✅    |
| Edit Own Complaint        | ✅                 | ❌               | ❌   | ✅    |
| Edit Other's Complaint    | ❌                 | ❌               | ❌   | ✅    |
| Resolve Own Complaint     | ✅ (within 72h)    | ❌               | ❌   | ✅    |
| Resolve Other's Complaint | ❌                 | ❌               | ❌   | ✅    |
| Delete Complaint          | ❌                 | ❌               | ❌   | ✅    |

---

## Automatic Features

### 1. Email Notifications

When a complaint is created:

- Email is automatically sent to `targetCompanyEmail`
- Email contains complaint details and 72-hour warning
- `emailSent` field tracks if email was successfully sent

### 2. Auto-Rejection (72 Hours)

- A cron job runs every hour
- Checks all "Pending" complaints
- If complaint is pending for more than 72 hours, automatically marks as "Rejected"
- No manual intervention required

---

## Setup Instructions

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Configure Email

Create a `.env` file based on `.env.example`:

```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

**For Gmail**:

1. Enable 2-factor authentication
2. Generate an App Password (https://myaccount.google.com/apppasswords)
3. Use the App Password in `EMAIL_PASS`

### 3. Start Server

```bash
npm start
```

The cron job will start automatically and check for overdue complaints every hour.

---

## Error Codes

- **400**: Bad Request (invalid data or business logic violation)
- **401**: Unauthorized (missing or invalid token)
- **403**: Forbidden (insufficient permissions)
- **404**: Not Found (complaint doesn't exist)
- **500**: Internal Server Error

---

## Example Workflow

1. **Supplier creates complaint**:

   ```bash
   POST /api/complaints
   # Email sent to target company
   # Status: Pending
   ```

2. **Within 72 hours - Supplier resolves**:

   ```bash
   PATCH /api/complaints/:id/resolve
   # Status: Resolved
   ```

3. **After 72 hours - Auto-rejection**:

   ```
   # Cron job runs
   # Status: Pending → Rejected (automatically)
   ```

4. **Users can view**:
   ```bash
   GET /api/complaints/all
   # Read-only access to all complaints
   ```

---

## Testing

### Create a Supplier User

```bash
POST /api/auth/register
{
  "name": "John Supplier",
  "email": "supplier@test.com",
  "password": "password123",
  "role": "supplier",
  "companyName": "Supplier Co."
}
```

### Login and Get Token

```bash
POST /api/auth/login
{
  "email": "supplier@test.com",
  "password": "password123"
}
```

### Create Complaint with Token

```bash
POST /api/complaints
Authorization: Bearer <your-token>
{
  "title": "Test Complaint",
  "description": "Test description",
  "targetCompanyEmail": "test@example.com",
  "targetCompany": "Test Company"
}
```

---

## Notes

- All timestamps are in UTC
- The 72-hour window is calculated from `createdAt` timestamp
- Email sending failures don't prevent complaint creation
- Cron job logs are visible in server console
