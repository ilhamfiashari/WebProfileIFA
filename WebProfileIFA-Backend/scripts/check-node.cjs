// Keep local native modules on the same Node LTS used by CI and deployment.
const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(`Backend requires Node.js 22 or newer; found ${process.version}. Run 'nvm use' in this directory, then retry the command.`);
  process.exit(1);
}
