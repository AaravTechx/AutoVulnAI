import { adminApi } from './frontend/src/api.ts';

// Mocking the environment for the script
(global as any).API_URL = 'http://localhost:3000';
(global as any).getToken = () => '...'; // This won't work without a real token

async function testAddUser() {
  try {
    // This will fail because of missing token, but I just want to see if it even reaches the server
    await adminApi.addUser('test', 'test@test.com', 'developer');
  } catch (e: any) {
    console.log('Error:', e.message);
  }
}
testAddUser();
