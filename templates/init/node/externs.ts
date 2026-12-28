// The functions main.ista declares as `extern`, each under its key: the file, the name and
// the types of its parameters. `ista run` loads this file because package.ista lists it, and
// host.ts gives it to the built program.
export default {
  '/pkg/main.greeting(String)': (name: string) => `Hello, ${name}!`,
};
