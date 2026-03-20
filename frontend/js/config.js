/**
 * API configuration — change PROD_API_URL to your Render backend URL after deploying
 */
const IS_PROD = window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
const API_BASE_URL = IS_PROD
  ? 'https://golfgive.onrender.com/api'
  : 'http://localhost:5000/api';
