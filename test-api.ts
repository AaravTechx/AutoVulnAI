import jwt from 'jsonwebtoken';

async function test() {
  const token = jwt.sign({ uid: '3b0bee7a-4706-4c28-adb9-6d9705b32d19', email: 'test@test.com', role: 'admin' }, process.env.JWT_SECRET || 'super-secret-key');
  
  const res = await fetch('http://localhost:3000/api/scans', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log('Scans Status:', res.status);
  console.log('Scans Body:', await res.text());

  const res2 = await fetch('http://localhost:3000/api/admin/users', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  console.log('Users Status:', res2.status);
  console.log('Users Body:', await res2.text());
}
test();
