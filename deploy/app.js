// Startup file for cPanel's "Setup Node.js App". Settings are read from .env next to this
// file (written by deploy/setup-env.sh). The build is kept in ./release so that its
// node_modules folder stays out of the application root, which cPanel manages itself.
const path = require("node:path");
try {
  process.loadEnvFile(path.join(__dirname, ".env"));
} catch {
  console.warn("No .env file yet: running on sample data.");
}
require("./release/server.js");
