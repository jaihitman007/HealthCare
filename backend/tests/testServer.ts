import http from 'http';
import app from '../src/app';
import axios from 'axios';
import { registerLeaveConflictListener } from '../src/events/leaveConflictHandler';

let server: http.Server | null = null;
let baseUrl = 'http://localhost:5000/api';

export async function setupTestServer(): Promise<string> {
  // Check if port 5000 is already active
  try {
    const check = await axios.get('http://localhost:5000/api/health', { timeout: 800 });
    if (check.status === 200) {
      baseUrl = 'http://localhost:5000/api';
      return baseUrl;
    }
  } catch {
    // Port 5000 is not running, start an in-memory test server
  }

  registerLeaveConflictListener();

  return new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr: any = server!.address();
      const port = addr.port;
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve(baseUrl);
    });
  });
}

export async function teardownTestServer(): Promise<void> {
  if (server) {
    return new Promise((resolve) => {
      server!.close(() => resolve());
    });
  }
}
