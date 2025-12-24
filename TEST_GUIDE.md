# Complaint Management System - API Test Script

## Prerequisites

1. Start the MongoDB server
2. Start the application server: `npm start`
3. Register users with different roles

---

## 1. Register Users

### Register Supplier

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Supplier",
    "email": "supplier@test.com",
    "password": "password123",
    "role": "supplier",
    "companyName": "Supplier Inc."
  }'
```

### Register Admin

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Admin User",
    "email": "admin@test.com",
    "password": "password123",
    "role": "admin"
  }'
```

### Register Regular User

```bash
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Regular User",
    "email": "user@test.com",
    "password": "password123",
    "role": "user"
  }'
```

---

## 2. Login and Get Tokens

### Login as Supplier

```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "supplier@test.com",
    "password": "password123"
  }'
```

Save the token from response:

```
SUPPLIER_TOKEN="<your-supplier-token>"
```

### Login as Admin

```bash
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@test.com",
    "password": "password123"
  }'
```

Save the token:

```
ADMIN_TOKEN="<your-admin-token>"
```

---

## 3. Create Complaint (Supplier Only)

```bash
curl -X POST http://localhost:8080/api/complaints \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SUPPLIER_TOKEN" \
  -d '{
    "title": "Payment Delay Issue",
    "description": "Invoice #12345 payment is overdue by 30 days",
    "amountDisputed": 5000,
    "targetCompanyEmail": "support@targetcompany.com",
    "targetCompany": "Target Company Inc."
  }'
```

**Expected Result**:

- Status 201
- Email sent to targetCompanyEmail
- Complaint created with status "Pending"

---

## 4. Get All Complaints

### As Supplier (sees own complaints)

```bash
curl -X GET http://localhost:8080/api/complaints \
  -H "Authorization: Bearer $SUPPLIER_TOKEN"
```

### As User and Admin (sees all complaints)

```bash
curl -X GET http://localhost:8080/api/complaints/all \
  -H "Authorization: Bearer $USER_TOKEN"
```

---

## 5. Get Single Complaint

```bash
curl -X GET http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Authorization: Bearer $SUPPLIER_TOKEN"
```

---

## 6. Update Complaint

### Update by Creator (Supplier)

```bash
curl -X PUT http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SUPPLIER_TOKEN" \
  -d '{
    "title": "Updated Payment Delay Issue",
    "description": "Updated description with more details",
    "amountDisputed": 6000
  }'
```

### Try Update by Different Supplier (Should Fail)

```bash
curl -X PUT http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $OTHER_SUPPLIER_TOKEN" \
  -d '{
    "title": "Should Fail"
  }'
```

**Expected Result**: Status 403 - Access forbidden

---

## 7. Resolve Complaint (Within 72 Hours)

### Resolve by Creator

```bash
curl -X PATCH http://localhost:8080/api/complaints/<COMPLAINT_ID>/resolve \
  -H "Authorization: Bearer $SUPPLIER_TOKEN"
```

**Expected Result**:

- Status 200
- Status changed to "Resolved"
- resolvedAt timestamp set

### Try Resolve After 72 Hours

First, you need to wait 72 hours or manually modify the database for testing.

```bash
curl -X PATCH http://localhost:8080/api/complaints/<COMPLAINT_ID>/resolve \
  -H "Authorization: Bearer $SUPPLIER_TOKEN"
```

**Expected Result**: Status 400 - Cannot resolve after 72 hours

---

## 8. Admin Actions

### Update Any Complaint (Admin)

```bash
curl -X PUT http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{
    "status": "Rejected"
  }'
```

### Delete Complaint (Admin Only)

```bash
curl -X DELETE http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

---

## 9. Test Authorization Failures

### User Try to Create Complaint (Should Fail)

```bash
curl -X POST http://localhost:8080/api/complaints \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d '{
    "title": "Should Fail",
    "description": "User cannot create",
    "targetCompanyEmail": "test@test.com",
    "targetCompany": "Test"
  }'
```

**Expected Result**: Status 403 - Access forbidden

### User Try to Edit Complaint (Should Fail)

```bash
curl -X PUT http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d '{
    "title": "Should Fail"
  }'
```

**Expected Result**: Status 403 - Users do not have permission to edit

---

## 10. Test Auto-Rejection

The cron job runs every hour. To test:

1. Create a complaint
2. Modify the `createdAt` date in MongoDB to be 73 hours ago:

```javascript
// In MongoDB shell or Compass
db.complaints.updateOne(
  { _id: ObjectId("<COMPLAINT_ID>") },
  { $set: { createdAt: new Date(Date.now() - 73 * 60 * 60 * 1000) } }
);
```

3. Wait for the cron job to run (next hour) or restart server
4. Check complaint status:

```bash
curl -X GET http://localhost:8080/api/complaints/<COMPLAINT_ID> \
  -H "Authorization: Bearer $SUPPLIER_TOKEN"
```

**Expected Result**: Status should be "Rejected"

---

## Common Issues

### Issue: Email not sending

- Check `.env` configuration
- Verify email credentials
- Check server logs for errors
- For Gmail, ensure App Password is used

### Issue: 401 Unauthorized

- Token expired or invalid
- Login again to get new token
- Ensure "Bearer " prefix in Authorization header

### Issue: 403 Forbidden

- User doesn't have permission for the action
- Check user role (supplier/admin/user)
- Verify complaint ownership for edit operations

### Issue: Auto-rejection not working

- Check if cron job is running (server logs)
- Verify complaint createdAt is more than 72 hours old
- Ensure server hasn't been restarted (cron schedules reset)
