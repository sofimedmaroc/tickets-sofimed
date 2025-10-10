const crypto = require('crypto');

// Your new JWT secret (generated above)
const JWT_SECRET = 'G2eNpNpAcBqRafbU6qYrLVJSzk01oHBUQ3YOyIPu-bE';

// Generate JWT tokens for anon and service_role
function generateJWT(payload, secret) {
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };

  const base64Header = Buffer.from(JSON.stringify(header)).toString('base64url');
  const base64Payload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${base64Header}.${base64Payload}`)
    .digest('base64url');

  return `${base64Header}.${base64Payload}.${signature}`;
}

// ANON key payload
const anonPayload = {
  role: 'anon',
  iss: 'supabase',
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + (10 * 365 * 24 * 60 * 60) // 10 years
};

// SERVICE_ROLE key payload
const serviceRolePayload = {
  role: 'service_role',
  iss: 'supabase',
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + (10 * 365 * 24 * 60 * 60) // 10 years
};

const anonKey = generateJWT(anonPayload, JWT_SECRET);
const serviceRoleKey = generateJWT(serviceRolePayload, JWT_SECRET);

console.log('\n=== NEW SUPABASE KEYS ===\n');
console.log('JWT_SECRET=' + JWT_SECRET);
console.log('\nANON_KEY=' + anonKey);
console.log('\nSERVICE_ROLE_KEY=' + serviceRoleKey);
console.log('\n=== UPDATE YOUR .new-venv FILE WITH THESE VALUES ===\n');
console.log('\nThen update your Next.js .env.local with:');
console.log('NEXT_PUBLIC_SUPABASE_URL=https://bdd.sofimedmaroc.com');
console.log('NEXT_PUBLIC_SUPABASE_ANON_KEY=' + anonKey);
console.log('SUPABASE_SERVICE_ROLE_KEY=' + serviceRoleKey);




