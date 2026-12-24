
import { isDevMode } from '@angular/core';

export const API_ORIGIN = isDevMode()
  ? 'http://localhost:5080'
  : 'https://shopsphere-api-ko8x.onrender.com';

export const API_BASE_URL = `${API_ORIGIN}/api`;
