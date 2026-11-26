/**
 * The cruise behind `aube run check:architecture`.
 *
 * It extends the main config and narrows the graph to the application's own
 * production modules. Packages and Node built-ins are outside the project's
 * structure. Tests import whatever they test, so leaving them in would add a
 * fan-in to every module and a folder link for every test that sits apart from
 * its subject.
 *
 * @type {import('dependency-cruiser').IConfiguration}
 */
module.exports = {
  extends: './.dependency-cruiser.cjs',
  options: {
    includeOnly: '^src/',
    exclude: {
      path: ['\\.test\\.ts$', '/__fixtures__/'],
    },
  },
};
