require('dotenv').config({ path: '.env' });

export default ({ config }) => {
  // Load from .env file
  const traccarToken = process.env.TRACCAR_TOKEN || '';
  const traccarBaseUrl = process.env.TRACCAR_BASE_URL || 'http://172.27.6.124:8082';
  const fastapiBaseUrl = process.env.FASTAPI_BASE_URL || 'http://172.27.6.242:8000';
  // Debug logs
  console.log('App Config - Loading environment variables:');
  console.log('- TRACCAR_BASE_URL:', traccarBaseUrl);
  console.log('- TRACCAR_TOKEN:', traccarToken ? '***' + traccarToken.slice(-4) : 'NOT SET');
  console.log('- FASTAPI_BASE_URL:', fastapiBaseUrl);
  return {
    ...config,
    plugins: ["expo-secure-store"],
    extra: {
      traccarBaseUrl,
      traccarToken,
      FASTAPI_BASE_URL: fastapiBaseUrl,
      KINDE_ISSUER_URL: "https://greenspaceapp.kinde.com",
      KINDE_CLIENT_ID: "42e5c8636c624b4fb84fb3922b3d89da",
      KINDE_POST_CALLBACK_URL: "https://auth.expo.io/@wmusonzah241/greenspace-app",
      KINDE_POST_LOGOUT_REDIRECT_URL: "https://auth.expo.io/@wmusonzah241/greenspace-app",
      eas: {
        projectId: "7c2f2c90-4da9-4d63-afd0-173b9f630b69"
      }
    }
  };
};
