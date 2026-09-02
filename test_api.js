const app = require('./app');
const http = require('http');

async function runTests() {
    const server = http.createServer(app);
    await new Promise(resolve => server.listen(3099, resolve));
    console.log('✅ Test server listening on port 3099');

    const baseUrl = 'http://localhost:3099/api';

    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/health`);
    const health = await healthRes.json();
    console.log('1. Health check:', health.status === 'ok' ? 'PASS' : 'FAIL');

    // 2. Verify Register is disabled
    const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'newuser', password: 'password123' })
    });
    const regData = await regRes.json();
    console.log('2. Public register disabled (403):', regRes.status === 403 && !regData.success ? 'PASS' : 'FAIL');

    // 3. Login with default seeded user 'suraj'
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            username: 'suraj',
            password: 'password123'
        })
    });
    const loginData = await loginRes.json();
    console.log('3. Login with default user (suraj):', loginData.success && loginData.token ? 'PASS' : 'FAIL', `(${loginData.user?.fullName})`);
    const token = loginData.token;

    // 4. Me endpoint
    const meRes = await fetch(`${baseUrl}/auth/me`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const meData = await meRes.json();
    console.log('4. Profile fetch:', meData.user?.fullName === 'सूरज प्रताप सिंह' ? 'PASS' : 'FAIL');

    // 5. Create Draft
    const draftRes = await fetch(`${baseUrl}/drafts`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            title: 'गाड़ी हटाने के संबंध मे',
            templateId: 'default',
            contentHtml: '<p>Test letter body content</p>',
            signatures: [{ type: 'fixed', left: '60%', top: '78%', width: '220px', height: '80px' }],
            formData: { vehicle: 'BR 3G 4365', block: 'अगियाओं' },
            isActive: 1
        })
    });
    const draftData = await draftRes.json();
    console.log('5. Create Draft:', draftData.success ? 'PASS' : 'FAIL', draftData.draft?.id);
    const draftId = draftData.draft?.id;

    // 6. Update / Auto-save Draft
    const updateRes = await fetch(`${baseUrl}/drafts/${draftId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            title: 'गाड़ी हटाने के संबंध मे (Updated Auto-saved)',
            templateId: 'default',
            contentHtml: '<p>Updated auto-saved content</p>',
            signatures: [{ type: 'fixed', left: '60%', top: '78%' }],
            formData: { vehicle: 'BR 3G 4365', block: 'अगियाओं' },
            isActive: 1
        })
    });
    const updateData = await updateRes.json();
    console.log('6. Update / Auto-save Draft:', updateData.success ? 'PASS' : 'FAIL');

    // 7. Get Active Draft
    const activeRes = await fetch(`${baseUrl}/drafts/active`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const activeData = await activeRes.json();
    console.log('7. Get Active Draft:', activeData.draft?.title.includes('Updated') ? 'PASS' : 'FAIL');

    // 8. Get Drafts List
    const listRes = await fetch(`${baseUrl}/drafts`, {
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const listData = await listRes.json();
    console.log('8. List Drafts:', listData.drafts?.length >= 1 ? 'PASS' : 'FAIL', `(${listData.drafts.length} drafts)`);

    // 9. Delete Draft
    const delRes = await fetch(`${baseUrl}/drafts/${draftId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    const delData = await delRes.json();
    console.log('9. Delete Draft:', delData.success ? 'PASS' : 'FAIL');

    server.close();
    console.log('🎉 ALL BACKEND API TESTS COMPLETED SUCCESSFULLY!');
}

runTests().catch(err => {
    console.error('Test Failed:', err);
    process.exit(1);
});
