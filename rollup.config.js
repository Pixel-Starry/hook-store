import typescript from '@rollup/plugin-typescript';
import dts from 'rollup-plugin-dts';
import pkg from './package.json';

export default [
  {
    input: 'src/index.tsx',
    plugins: [
      typescript(),
      // babel()
    ],
    output: {
      file: 'dist/index.js',
      format: 'es',
    },
    external: ['react'],
  },
  {
    // 生成 .d.ts 类型声明文件
    input: './src/index.tsx',
    output: {
      file: pkg.typings,
      format: 'es',
    },
    plugins: [dts()],
  },
];
