// The functions main.ista declares as `extern`, each under its key: the file, the name and
// the types of its parameters. `ista run` and the
// built main.mjs load this file because package.ista lists it.
export default {
  '/pkg/main.greeting(String)': (name: string) => `Hello, ${name}!`,
};
