# 🔐 Reset Admin Credentials

## Quick Reset

### Option 1: Using Default Credentials
```bash
npm run reset-admin
```

This will reset admin to default credentials (see script for details):
- **Email:** `admin@marketplace.com`
- **Password:** `[Use a strong password - see script]`
- **Username:** `admin`

### Option 2: Custom Credentials
```bash
node reset-admin.js your-email@example.com YourNewPassword123 YourUsername
```

**Example:**
```bash
node reset-admin.js admin@mycompany.com SecurePass123! admin
```

## Steps to Reset

1. **Stop the server** (if running)
   ```bash
   # Press Ctrl+C if server is running
   ```

2. **Run the reset script**
   ```bash
   npm run reset-admin
   ```
   
   Or with custom credentials:
   ```bash
   node reset-admin.js your-email@example.com YourPassword123 admin
   ```

3. **Restart the server**
   ```bash
   npm run dev
   ```

4. **Login with new credentials**
   - Go to `http://localhost:3000/login`
   - Use your new email and password

## After Reset

✅ Your admin credentials have been reset
✅ You can now login with the new credentials
✅ All admin permissions are preserved

## Redeployment

### For Local Development:
```bash
npm run dev
```

### For Production Deployment:

#### Docker:
```bash
npm run docker:build
npm run docker:up
```

#### Railway/Render:
1. Push your changes to GitHub
2. Platform will auto-deploy
3. Make sure environment variables are set:
   - `JWT_SECRET` (required)
   - `MAXELPAY_API_KEY` (if using payments)
   - `MAXELPAY_SECRET_KEY` (if using payments)

## Security Notes

⚠️ **Important:**
- Change your password after first login
- Use a strong password (min 8 characters, mix of letters, numbers, symbols)
- Never share your admin credentials
- Keep your `.env` file secure

## Troubleshooting

**Script doesn't run?**
- Make sure you're in the project root directory
- Ensure Node.js is installed: `node --version`

**Can't login after reset?**
- Make sure server is restarted
- Check that `server/data/users.json` was updated
- Verify the email/password you used

**Still having issues?**
- Check `server/data/users.json` manually
- Ensure the admin user has `"role": "admin"`
- Verify password hash was created correctly



