'use strict';

const { createApp } = require('./src/app');
const config = require('./src/config');

createApp().listen(config.port, () => {
  console.log(`Listening on http://localhost:${config.port}`);
  console.log(`  tech: http://tech.localhost:${config.port}  art: http://art.localhost:${config.port}`);
});
