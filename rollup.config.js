const typescript = require('rollup-plugin-typescript2');
const { nodeResolve } = require('@rollup/plugin-node-resolve');

module.exports = [
  // ES Module build
  {
    input: 'src/index.ts',
    output: {
      file: 'dist/index.esm.js',
      format: 'es',
      sourcemap: true
    },
    plugins: [
      nodeResolve({
        browser: true,
        preferBuiltins: false
      }),
      typescript({
        typescript: require('typescript'),
        tsconfig: 'tsconfig.json',
        clean: true
      })
    ],
    external: []
  },
  // CommonJS build
  {
    input: 'src/index.ts',
    output: {
      file: 'dist/index.js',
      format: 'cjs',
      sourcemap: true,
      exports: 'named'
    },
    plugins: [
      nodeResolve({
        browser: false,
        preferBuiltins: true
      }),
      typescript({
        typescript: require('typescript'),
        tsconfig: 'tsconfig.json',
        clean: false
      })
    ],
    external: []
  },
  // UMD build for browsers (global variable)
  {
    input: 'src/index.ts',
    output: {
      file: 'dist/index.umd.js',
      format: 'umd',
      name: 'NullDropSDK',
      sourcemap: true
    },
    plugins: [
      nodeResolve({
        browser: true,
        preferBuiltins: false
      }),
      typescript({
        typescript: require('typescript'),
        tsconfig: 'tsconfig.json',
        clean: false
      })
    ],
    external: []
  }
];