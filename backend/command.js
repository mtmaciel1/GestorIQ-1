require('dotenv').config({ quiet: true });
const { migrate, query, closeDatabase } = require('./src/config/database');
const { bootstrap } = require('./src/services/userService');
const { seed } = require('./src/services/demoSeed');

const actions = {
  migrate,
  'seed-admin': () => bootstrap({
    nome: process.env.ADMIN_NAME || 'Administrador',
    email: process.env.ADMIN_EMAIL,
    senha: process.env.ADMIN_PASSWORD,
  }, process.argv.includes('--promote-existing')),
  seed,
  health: () => query('SELECT 1'),
};

async function main() {
  const command = process.argv[2];
  if (!command || command === 'help') {
    console.log('Usage: node command.js migrate | seed-admin [--promote-existing] | seed | health');
    return;
  }
  if (!Object.hasOwn(actions, command)) throw new Error('Unknown command. Run node command.js help.');
  await actions[command]();
  console.log(`${command} complete`);
}

main().finally(closeDatabase).catch((error) => {
  console.error(error.statusCode || !error.code ? error.message : `Database error (${error.code})`);
  process.exitCode = 1;
});
