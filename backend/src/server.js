const app = require('./app');
const env = require('./config/env');

const PORT = Number(env.PORT) || 4000;

function startServer(port = PORT) {
  const server = app.listen(port, () => {
    console.log(`StockPulse backend listening on http://localhost:${port}`);
  });

  const gracefulShutdown = (signal) => {
    console.log(`Received ${signal}. Shutting down gracefully.`);
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  startServer,
};
