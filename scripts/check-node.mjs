// Runs before `npm install`. Older Node versions skip packages the build needs
// (such as sharp) and only fail later, with an unrelated-looking error.
const MIN = 20;
if (Number(process.versions.node.split('.')[0]) < MIN) {
  console.error(`This site needs Node.js ${MIN} or newer; you have ${process.version}. Get it from https://nodejs.org and run npm install again.`);
  process.exit(1);
}
