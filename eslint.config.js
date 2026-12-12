const globals = require("globals");

module.exports = [
  {
    files: ["**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: globals.node
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "no-unreachable": "error",
      "eqeqeq": "error",
      "no-duplicate-imports": "error"
    }
  },
  {
    files: ["services/frontend/**/*.js"],
    languageOptions: {
      globals: globals.browser
    }
  }
];
