require('dotenv').config();
const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
    console.log('====================================================');
    console.log(`🚀 Letter Studio Server running locally on:`);
    console.log(`   👉 Local:   http://localhost:${PORT}`);
    console.log(`   👉 Network: http://<your-local-ip>:${PORT}`);
    console.log('   🔐 Auth & Cloud Draft Auto-Save Ready');
    console.log('====================================================');
});
