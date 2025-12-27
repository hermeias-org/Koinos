const fs = require('fs').promises;
const path = require('path');

// Use server's node_modules
const serverNodeModules = path.join(__dirname, 'server', 'node_modules');
const bcrypt = require(path.join(serverNodeModules, 'bcryptjs'));
const { v4: uuidv4 } = require(path.join(serverNodeModules, 'uuid'));

const USERS_FILE = path.join(__dirname, 'server', 'data', 'users.json');

async function resetAdmin() {
  try {
    // Read current users
    const usersData = await fs.readFile(USERS_FILE, 'utf8');
    const users = JSON.parse(usersData);

    // Get new credentials from command line or use defaults
    // IMPORTANT: Always provide a strong password via command line argument in production!
    const newEmail = process.argv[2] || 'admin@marketplace.com';
    const newPassword = process.argv[3] || 'CHANGE_THIS_PASSWORD_IMMEDIATELY';
    const newUsername = process.argv[4] || 'admin';

    console.log('\n🔐 Resetting Admin Credentials...\n');
    console.log(`New Email: ${newEmail}`);
    console.log(`New Username: ${newUsername}`);
    console.log(`New Password: ${newPassword}\n`);

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Find existing admin or create new one
    let adminUser = users.find(u => u.role === 'admin');
    
    if (adminUser) {
      // Update existing admin
      console.log('📝 Updating existing admin user...');
      adminUser.email = newEmail;
      adminUser.username = newUsername;
      adminUser.password = hashedPassword;
      adminUser.role = 'admin';
      adminUser.banned = false;
      adminUser.banExpires = null;
      adminUser.banReason = null;
    } else {
      // Create new admin user
      console.log('✨ Creating new admin user...');
      adminUser = {
        id: uuidv4(),
        username: newUsername,
        email: newEmail,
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
          totalSales: 0,
          totalRatings: 0
        }
      };
      users.push(adminUser);
    }

    // Save updated users
    await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
    
    console.log('\n✅ Admin credentials reset successfully!');
    console.log('\n📋 Login Credentials:');
    console.log(`   Email: ${newEmail}`);
    console.log(`   Password: ${newPassword}`);
    console.log('\n⚠️  Remember to change your password after first login!');
    console.log('\n🚀 Next steps:');
    console.log('   1. Restart your server');
    console.log('   2. Login with the new credentials');
    console.log('   3. Deploy your application\n');

  } catch (error) {
    console.error('❌ Error resetting admin:', error);
    process.exit(1);
  }
}

// Run the reset
resetAdmin();

