const axios = require('axios');

const TRACCAR_URL = 'http://172.27.6.124:8082/';
const TRACCAR_TOKEN = 'e8d3a278-2523-44eb-bcc5-806aeda70863';

const payload = {
  to: '+263785800241',
  message: 'Test SMS from Node.js script'
};

axios.post(TRACCAR_URL, payload, {
  headers: {
    'Content-Type': 'application/json',
    'Authorization': TRACCAR_TOKEN
  }
}).then(res => {
  console.log('Success:', res.status, res.data);
}).catch(err => {
  if (err.response) {
    console.log('Error:', err.response.status, err.response.data);
  } else {
    console.log('Error:', err.message);
  }
});
