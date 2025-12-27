# 🔐 Admin Panel Setup Guide

## Quick Start

### Windows:
```bash
admin.bat
```

### Mac/Linux:
```bash
chmod +x admin.sh
./admin.sh
```

Or manually navigate to: `http://localhost:3000/admin`

---

## Making a User an Admin

### Option 1: Direct Database Edit (Development) - **EASIEST**

1. Stop the server (if running)
2. Open `server/data/users.json`
3. Find the user you want to make admin
4. Add these fields to the user object:
   ```json
   "role": "admin",
   "banned": false,
   "banExpires": null,
   "banReason": null
   ```
5. If the user doesn't have a `role` field, add it and set to `"admin"`
6. Save the file
7. Restart the server

**Example:**
```json
{
  "id": "user-id",
  "username": "Kay",
  "email": "user@example.com",
  "password": "hashed-password",
  "createdAt": "2025-12-10T13:50:25.937Z",
  "role": "admin",
  "banned": false,
  "banExpires": null,
  "banReason": null,
  "profile": {
    "bio": "",
    "location": "",
    "rating": 0,
    "totalSales": 0,
    "totalRatings": 0
  }
}
```

### Option 2: Using Admin Panel (If you already have an admin)

1. Login as an existing admin
2. Go to Admin Panel → Users tab
3. Find the user
4. Click "Make Admin" button (if implemented)

### Option 3: Create Admin User via Code

Add this to `server/index.js` temporarily (after line 91, before routes):

```javascript
// Create admin user on startup (development only)
async function createAdminUser() {
  const users = await readData(USERS_FILE);
  const adminEmail = 'admin@marketplace.com';
  
  if (!users.find(u => u.email === adminEmail)) {
    const hashedPassword = await bcrypt.hash('admin123', 10);
    const adminUser = {
      id: uuidv4(),
      username: 'admin',
      email: adminEmail,
      password: hashedPassword,
      role: 'admin',
      banned: false,
      banExpires: null,
      banReason: null,
      createdAt: new Date().toISOString(),
      profile: {
        bio: 'Administrator',
        location: '',
        rating: 0,
        totalSales: 0
      }
    };
    users.push(adminUser);
    await writeData(USERS_FILE, users);
    console.log('Admin user created: admin@marketplace.com / admin123');
  }
}

// Uncomment this line to create admin user on startup
// createAdminUser();
```

**Default Admin Credentials:**
- Email: `admin@marketplace.com`
- Password: `admin123`

⚠️ **Remember to change the password after first login!**

---

## Admin Panel Features

### 📊 Statistics Tab
- Total users and admins
- Banned users count
- Product statistics (total, available, disabled, sold)
- Transaction statistics

### 👥 Users Tab
- View all users
- See user details (email, role, status, products count)
- **Ban users temporarily** (with duration in days)
- **Ban users permanently** (leave days empty)
- **Unban users**
- View ban reasons and expiry dates

### 📦 Products Tab
- View all products
- See product details (title, seller, price, category, status)
- **Disable products** (hide from marketplace)
- **Enable products** (make available again)
- **Delete products** (permanent removal)

---

## Banning Users

### Temporary Ban
1. Go to Admin Panel → Users tab
2. Click "Ban" button next to user
3. Enter number of days (e.g., 7 for 1 week)
4. Enter reason (optional but recommended)
5. Click "Ban for X days"

### Permanent Ban
1. Go to Admin Panel → Users tab
2. Click "Ban" button next to user
3. Leave "Ban Duration" field empty
4. Enter reason
5. Click "Permanently Ban"

### Unban User
1. Go to Admin Panel → Users tab
2. Find banned user (highlighted in yellow)
3. Click "Unban" button

---

## Product Management

### Disable Product
- Hides product from marketplace
- Product remains in database
- Can be re-enabled later

### Delete Product
- **Permanent action** - cannot be undone
- Product is completely removed from database
- Use with caution!

---

## Security Notes

1. **Admin users cannot be banned** - System prevents banning admin accounts
2. **Change default passwords** - If using default admin, change password immediately
3. **Protect admin accounts** - Use strong passwords for admin users
4. **Audit logs** - Consider adding logging for admin actions in production

---

## Troubleshooting

**Can't access admin panel?**
- Ensure you're logged in
- Check that your user has `role: "admin"` in the database
- Try logging out and back in

**Server not running?**
- Run `npm run dev` from root directory
- Or `cd server && npm start` for server only

**Admin panel shows "Access denied"?**
- Your user account doesn't have admin role
- Edit `server/data/users.json` to set `"role": "admin"`

---

## Production Recommendations

1. **Remove default admin creation code** before deploying
2. **Use environment variables** for admin email/password
3. **Add audit logging** for all admin actions
4. **Implement 2FA** for admin accounts
5. **Restrict admin panel access** by IP if possible
6. **Regular security audits** of admin actions

